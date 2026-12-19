const express = require('express');
const multer = require('multer');
const { oracle, withConnection, query } = require('../config/db');
const { embedImage } = require('../config/private-ai');

const router = express.Router();
const upload = multer({ limits: { fileSize: 4 * 1024 * 1024, files: 1 } });

function endpoint(work) {
  return (req, res, next) => withConnection(connection => work(connection, req, res)).catch(next);
}

router.get('/summary', endpoint(async (db, req, res) => {
  const [metrics] = await query(db, `
    SELECT COUNT(*) AS samples, COUNT(DISTINCT car_id) AS cars,
           MAX(coolant_c) AS peak_c, MAX(temp_limit_c) AS limit_c,
           SUM(is_over_limit) AS over_limit, SUM(is_derated) AS derated,
           (SELECT COUNT(*) FROM gold_cooling_watch) AS watched,
           (SELECT COUNT(*) FROM operations_agent_run) AS agent_runs,
           (SELECT COUNT(*) FROM cooling_kit WHERE program_id = 'COOL-1' AND delivery_status = 'Delivered') AS delivered,
           (SELECT NVL(SUM(kits_required), 0) FROM cooling_program WHERE program_id = 'COOL-1') AS required
    FROM gold_telemetry WHERE race_id = 'PREV'
  `);
  const [nextRace] = await query(db, "SELECT * FROM race_session WHERE phase = 'UPCOMING' ORDER BY race_offset_hours FETCH FIRST 1 ROW ONLY");
  const [program] = await query(db, "SELECT * FROM cooling_program WHERE program_id = 'COOL-1'");
  res.json({
    metrics,
    nextRace,
    program,
    suppliers: await query(db, 'SELECT g.* FROM gold_supplier_readiness g JOIN supplier_scenario s ON s.supplier_id = g.supplier_id WHERE s.program_id = :id ORDER BY g.package_usd', { id: 'COOL-1' }),
    kits: await query(db, 'SELECT * FROM cooling_kit WHERE program_id = :id ORDER BY kit_id', { id: 'COOL-1' }),
  });
}));

router.get('/activity-breakdown', endpoint(async (db, req, res) => {
  res.json(await query(db, `
    SELECT car_id, COUNT(*) AS samples, SUM(is_over_limit) AS over_limit,
           SUM(is_derated) AS reduced_power, ROUND(AVG(coolant_c), 1) AS mean_c
    FROM gold_telemetry WHERE race_id = 'PREV' GROUP BY car_id ORDER BY car_id
  `));
}));

router.get('/telemetry', endpoint(async (db, req, res) => {
  const minutes = Number(req.query.minutes ?? 80);
  if (![20, 40, 80].includes(minutes)) return res.status(400).json({ error: 'Choose 20, 40 or 80 minutes.' });
  res.json(await query(db, `
    SELECT car_id, elapsed_min, coolant_c, temp_limit_c, requested_power_pct, delivered_power_pct, is_derated
    FROM gold_telemetry
    WHERE race_id = 'PREV'
      AND elapsed_min >= (SELECT MAX(elapsed_min) FROM gold_telemetry WHERE race_id = 'PREV') - :minutes
    ORDER BY elapsed_min, car_id
  `, { minutes }));
}));

async function watched(db, family, search, imageVector) {
  if (imageVector) {
    const [status] = await query(db, 'SELECT COUNT(*) AS indexed_count FROM cooling_drawing WHERE image_vector IS NOT NULL');
    if (!status.indexed_count) {
      throw Object.assign(new Error('Design images have not been indexed.'), { status: 503 });
    }
  }
  const binds = { family: family || null };
  let distance = 'CAST(NULL AS NUMBER)';
  if (imageVector) {
    binds.imageVector = imageVector;
    distance = '(SELECT MIN(VECTOR_DISTANCE(img.image_vector, TO_VECTOR(:imageVector), COSINE)) FROM cooling_drawing img WHERE img.design_id = d.design_id AND img.image_vector IS NOT NULL)';
  } else if (search) {
    binds.search = search;
    distance = 'VECTOR_DISTANCE(d.semantic_vector, VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING :search AS DATA), COSINE)';
  }
  return query(db, `
    SELECT w.*, ${distance} AS distance
    FROM gold_cooling_watch w JOIN cooling_design d ON d.design_id = w.design_id
    WHERE (:family IS NULL OR w.family = :family)
      ${imageVector ? 'AND EXISTS (SELECT 1 FROM cooling_drawing img WHERE img.design_id = d.design_id AND img.image_vector IS NOT NULL)' : ''}
    ORDER BY distance NULLS LAST, w.design_id
  `, binds);
}

router.get('/watched', endpoint(async (db, req, res) => {
  const { family, search } = req.query;
  if (Object.values({ family, search }).some(value => value !== undefined && (typeof value !== 'string' || value.length > 240))) {
    return res.status(400).json({ error: 'Invalid search or filter.' });
  }
  res.json(await watched(db, family, search?.trim()));
}));

router.post('/watched-image-search', upload.single('file'), endpoint(async (db, req, res) => {
  const buffer = req.file?.buffer;
  const png = buffer?.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  const jpeg = buffer?.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
  if (!png && !jpeg) return res.status(400).json({ error: 'Upload a PNG or JPG up to 4 MB.' });
  const family = req.body.family;
  if (family !== undefined && (typeof family !== 'string' || family.length > 50)) {
    return res.status(400).json({ error: 'Invalid design family.' });
  }
  const imageVector = await embedImage(buffer).catch(error => {
    throw Object.assign(new Error('Visual matching is unavailable. Try again when the Private AI service is reachable.', { cause: error }), { status: 503 });
  });
  res.json(await watched(db, family, '', imageVector));
}));

router.get('/designs/:id', endpoint(async (db, req, res) => {
  const binds = { id: req.params.id };
  const [design] = await query(db, 'SELECT * FROM gold_cooling_watch WHERE design_id = :id', binds);
  if (!design) return res.status(404).json({ error: 'Design not found.' });
  const sites = await query(db, `
    SELECT s.site_name, s.latitude, s.longitude, c.available, c.reserved,
           ROUND(SDO_GEOM.SDO_DISTANCE(s.location, target.location, 0.05, 'unit=KM'), 1) AS circuit_km
    FROM design_site_capacity c JOIN readiness_site s ON s.site_id = c.site_id
    CROSS JOIN (SELECT location FROM readiness_site WHERE site_id = 'TRACK') target
    WHERE c.design_id = :id ORDER BY circuit_km
  `, binds);
  const requirements = await query(db, `
    SELECT requirement_name, requirement_type, document_id
    FROM GRAPH_TABLE(cooling_requirements_graph
      MATCH (d IS cooling_design)-[e IS design_requires]->(r IS design_requirement)
      WHERE d.design_id = :id
      COLUMNS (r.requirement_name AS requirement_name, r.requirement_type AS requirement_type, r.document_id AS document_id))
    ORDER BY requirement_type
  `, binds);
  const simulations = await query(db, `
    SELECT s.run_id, r.race_name, r.ambient_c, s.peak_c, r.temp_limit_c, s.evidence_label
    FROM simulation_run s JOIN race_session r ON r.race_id = s.race_id
    WHERE s.design_id = :id ORDER BY r.race_offset_hours
  `, binds);
  const [document] = await query(db, 'SELECT document_id FROM cooling_design WHERE design_id = :id', binds);
  const drawings = await query(db, `
    SELECT drawing_id, drawing_title, drawing_kind, drawing_path
    FROM cooling_drawing WHERE design_id = :id ORDER BY drawing_kind, drawing_id
  `, binds);
  res.json({ design, sites, requirements, simulations, document, drawings });
}));

router.get('/designs/:id/duality', endpoint(async (db, req, res) => {
  const result = await db.execute(`
    SELECT JSON_SERIALIZE(data RETURNING CLOB) AS document
    FROM cooling_design_dv WHERE JSON_VALUE(data, '$._id') = :id
  `, { id: req.params.id }, {
    fetchTypeHandler: metadata => metadata.dbType === oracle.DB_TYPE_CLOB ? { type: oracle.STRING } : undefined,
  });
  const [row] = result.rows;
  if (!row) return res.status(404).json({ error: 'Design not found.' });
  res.json(JSON.parse(row.DOCUMENT));
}));

router.get('/document-search', endpoint(async (db, req, res) => {
  const { search, scope } = req.query;
  if (typeof search !== 'string' || !search.trim() || search.length > 240) {
    return res.status(400).json({ error: 'Enter an engineering question up to 240 characters.' });
  }
  res.json(await query(db, `
    WITH embedded AS (SELECT VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING :search AS DATA) AS vector_value FROM dual)
    SELECT c.document_id, d.title, c.chunk_number, c.section_title, c.passage,
           VECTOR_DISTANCE(c.embedding, e.vector_value, COSINE) AS distance
    FROM engineering_document_chunk c JOIN engineering_document d ON d.document_id = c.document_id
    CROSS JOIN embedded e
    WHERE CASE WHEN c.document_id IN ('ENG-RPT-01', 'SPEC-B', 'TP-B-01') THEN 1 ELSE 0 END = :foundation
    ORDER BY distance, c.document_id, c.chunk_number FETCH FIRST 8 ROWS ONLY
  `, { search: search.trim(), foundation: scope === 'foundation' ? 1 : 0 }));
}));

router.get('/documents/:id', endpoint(async (db, req, res) => {
  const [document] = await query(db, 'SELECT * FROM engineering_document WHERE document_id = :id', { id: req.params.id });
  if (!document) return res.status(404).json({ error: 'Document not found.' });
  res.json(document);
}));

module.exports = router;
