const express = require('express');
const { oracle, query, withConnection } = require('../config/db');

const router = express.Router();

function route(handler) {
  return (req, res, next) => withConnection(db => handler(db, req, res)).catch(next);
}

function getSearch(req) {
  const { search = '' } = req.query;
  if (typeof search !== 'string' || search.length > 240) {
    throw Object.assign(new Error('Enter up to 240 characters to search.'), { status: 400 });
  }
  return search.trim();
}

function pagination(req) {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 12);
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000
    || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
    throw Object.assign(new Error('Choose a valid page and page size.'), { status: 400 });
  }
  return { page, limit, offset: (page - 1) * limit };
}

async function paged(db, sql, binds, orderBy, page) {
  const [{ total }] = await query(db, `SELECT COUNT(*) AS total FROM (${sql})`, binds);
  const rows = await query(db, `
    ${sql} ORDER BY ${orderBy}
    OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY
  `, { ...binds, offset: page.offset, limit: page.limit });
  return { rows, total, page: page.page, limit: page.limit };
}

router.get('/catalog/families', route(async (db, req, res) => {
  res.json(await query(db, 'SELECT DISTINCT family FROM cooling_design ORDER BY family'));
}));

router.get('/catalog/page', route(async (db, req, res) => {
  const text = getSearch(req);
  const { family = '' } = req.query;
  if (typeof family !== 'string' || family.length > 50) return res.status(400).json({ error: 'Choose a valid design family.' });
  res.json(await paged(db, `
    SELECT w.*, d.document_id FROM gold_cooling_watch w JOIN cooling_design d ON d.design_id = w.design_id
    WHERE (:family IS NULL OR w.family = :family)
      AND (:needle IS NULL OR INSTR(LOWER(w.design_name || ' ' || w.family || ' ' || w.description), LOWER(:needle)) > 0)
  `, { family: family || null, needle: text || null }, 'design_id', pagination(req)));
}));

router.get('/catalog', route(async (db, req, res) => {
  res.json(await query(db, `
    SELECT w.*, d.document_id FROM gold_cooling_watch w
    JOIN cooling_design d ON d.design_id = w.design_id ORDER BY w.design_id
  `));
}));

router.get('/notices', route(async (db, req, res) => {
  const search = getSearch(req);
  const binds = search ? { search } : {};
  const distance = search
    ? 'VECTOR_DISTANCE(n.embedding, VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING :search AS DATA), COSINE)'
    : 'CAST(NULL AS NUMBER)';
  res.json(await query(db, `
    SELECT n.notice_id, n.race_id, n.document_id, n.severity, n.notice_type, n.title, n.detail,
           t.car_id, t.elapsed_min, t.coolant_c, t.requested_power_pct, t.delivered_power_pct,
           ${distance} AS distance
    FROM thermal_notice n LEFT JOIN gold_telemetry t ON t.event_id = n.event_id
    ORDER BY distance NULLS LAST, n.notice_id
  `, binds));
}));

router.get('/live-telemetry', route(async (db, req, res) => {
  const { window = '15', overLimit = '0' } = req.query;
  if (!['5', '15', '60'].includes(window) || !['0', '1'].includes(overLimit)) {
    return res.status(400).json({ error: 'Choose a supported time window and alert filter.' });
  }
  const binds = { minutes: Number(window), overLimit: Number(overLimit) };
  const predicate = `landed_at >= CAST(SYSTIMESTAMP AS TIMESTAMP) - NUMTODSINTERVAL(:minutes, 'MINUTE')
    AND (:overLimit = 0 OR is_over_limit = 1)`;
  const rows = await query(db, `
    SELECT event_id, landed_at, car_id, coolant_c, temp_limit_c, is_over_limit, is_derated, replayed_from
    FROM gold_live_telemetry WHERE ${predicate}
    ORDER BY landed_at DESC, event_id DESC FETCH FIRST 50 ROWS ONLY
  `, binds);
  const summary = await query(db, `
    SELECT car_id, COUNT(*) AS samples, SUM(is_over_limit) AS over_limit,
           SUM(is_derated) AS reduced_power, MAX(coolant_c) AS peak_c
    FROM gold_live_telemetry WHERE ${predicate}
    GROUP BY car_id ORDER BY car_id
  `, binds);
  res.json({ rows, summary });
}));

router.get('/graph/network/:id', route(async (db, req, res) => {
  const depth = Number(req.query.depth ?? 2);
  if (![1, 2].includes(depth)) return res.status(400).json({ error: 'Choose graph depth 1 or 2.' });
  const binds = { id: req.params.id };
  const [root] = await query(db, 'SELECT design_id, design_name FROM cooling_design WHERE design_id = :id', binds);
  if (!root) return res.status(404).json({ error: 'Cooling design not found.' });
  const direct = await query(db, `
    SELECT * FROM GRAPH_TABLE(engineering_network
      MATCH (d IS design)-[e IS requires]->(r IS requirement)
      WHERE d.design_id = :id
      COLUMNS (d.design_id AS source_id, r.requirement_id AS target_id, r.requirement_name AS target_name))
    ORDER BY target_id
  `, binds);
  const evidence = depth === 2 ? await query(db, `
    SELECT * FROM GRAPH_TABLE(engineering_network
      MATCH (d IS design)-[e IS requires]->(r IS requirement)-[s IS cites]->(doc IS evidence)
      WHERE d.design_id = :id
      COLUMNS (r.requirement_id AS source_id, doc.document_id AS target_id, doc.title AS target_name))
    ORDER BY source_id, target_id
  `, binds) : [];
  res.json({ root, direct, evidence });
}));

const examples = [
  { id: 'priority-hubs', title: 'Designs with linked requirements', sql: `
SELECT design_id, design_name, COUNT(*) AS linked_requirements
FROM GRAPH_TABLE(engineering_network
  MATCH (d IS design)-[e IS requires]->(r IS requirement)
  COLUMNS (d.design_id AS design_id, d.design_name AS design_name))
GROUP BY design_id, design_name HAVING COUNT(*) >= :minimum ORDER BY linked_requirements DESC`.trim() },
  { id: 'change-impact', title: 'Shared evidence and affected designs', sql: `
SELECT document_id, title, COUNT(DISTINCT design_id) AS affected_designs
FROM GRAPH_TABLE(engineering_network
  MATCH (d IS design)-[e IS requires]->(r IS requirement)-[s IS cites]->(doc IS evidence)
  COLUMNS (d.design_id AS design_id, doc.document_id AS document_id, doc.title AS title))
GROUP BY document_id, title HAVING COUNT(DISTINCT design_id) >= :minimum
ORDER BY affected_designs DESC, document_id`.trim() },
  { id: 'evidence-hubs', title: 'Evidence cited by multiple requirements', sql: `
SELECT document_id, title, COUNT(*) AS citations
FROM GRAPH_TABLE(engineering_network
  MATCH (r IS requirement)-[s IS cites]->(doc IS evidence)
  COLUMNS (doc.document_id AS document_id, doc.title AS title))
GROUP BY document_id, title HAVING COUNT(*) >= :minimum ORDER BY citations DESC`.trim() },
];

router.get('/graph/examples', (req, res) => res.json(examples));
router.get('/graph/examples/:id', route(async (db, req, res) => {
  const example = examples.find(item => item.id === req.params.id);
  if (!example) return res.status(404).json({ error: 'Graph query not found.' });
  const minimum = Number(req.query.minimum ?? 1);
  if (!Number.isSafeInteger(minimum) || minimum < 1 || minimum > 100) {
    return res.status(400).json({ error: 'Enter a relationship minimum from 1 to 100.' });
  }
  res.json(await query(db, example.sql, { minimum }));
}));

router.get('/orders', route(async (db, req, res) => {
  res.json(await query(db, 'SELECT * FROM gold_kit_order ORDER BY CASE WHEN order_id = \'KIT-PO-204\' THEN 0 ELSE 1 END, order_id'));
}));

router.get('/orders/filters', route(async (db, req, res) => {
  const statuses = await query(db, 'SELECT DISTINCT order_status FROM gold_kit_order ORDER BY order_status');
  const outcomes = await query(db, 'SELECT DISTINCT outcome FROM gold_kit_order ORDER BY outcome');
  res.json({ statuses, outcomes });
}));

router.get('/orders/page', route(async (db, req, res) => {
  const { status = '', outcome = '' } = req.query;
  if ([status, outcome].some(value => typeof value !== 'string' || value.length > 32)) {
    return res.status(400).json({ error: 'Choose a valid order status or sourcing outcome.' });
  }
  res.json(await paged(db, `
    SELECT * FROM gold_kit_order
    WHERE (:status IS NULL OR order_status = :status) AND (:outcome IS NULL OR outcome = :outcome)
  `, { status: status || null, outcome: outcome || null }, "CASE WHEN order_id = 'KIT-PO-204' THEN 0 ELSE 1 END, order_id", pagination(req)));
}));

router.get('/orders/:id', route(async (db, req, res) => {
  const binds = { id: req.params.id };
  const [order] = await query(db, 'SELECT * FROM gold_kit_order WHERE order_id = :id', binds);
  if (!order) return res.status(404).json({ error: 'Kit order not found.' });
  const lines = await query(db, 'SELECT l.*, quantity * unit_cost_usd AS total_usd FROM kit_order_line l WHERE order_id = :id ORDER BY line_id', binds);
  const stops = await query(db, `
    SELECT r.*, s.site_name, s.latitude, s.longitude
    FROM kit_route_stop r JOIN readiness_site s ON s.site_id = r.site_id
    WHERE r.order_id = :id ORDER BY r.stop_number
  `, binds);
  const inspections = await query(db, `
    SELECT i.* FROM kit_order o JOIN cooling_kit k ON k.program_id = o.program_id
    JOIN kit_inspection i ON i.kit_id = k.kit_id WHERE o.order_id = :id ORDER BY i.inspection_id
  `, binds);
  const approvals = await query(db, 'SELECT * FROM approval_event WHERE order_id = :id ORDER BY approval_id', binds);
  const staffing = await query(db, `
    SELECT a.*, w.staff_name, w.qualifications
    FROM kit_order o JOIN staffing_assignment a ON a.program_id = o.program_id
    JOIN workshop_staff w ON w.staff_id = a.staff_id WHERE o.order_id = :id ORDER BY a.assignment_id
  `, binds);
  res.json({ order, lines, stops, inspections, approvals, staffing });
}));

router.get('/orders/:id/duality', route(async (db, req, res) => {
  const { rows } = await db.execute(
    "SELECT JSON_SERIALIZE(data RETURNING CLOB) AS document FROM kit_order_dv WHERE JSON_VALUE(data, '$._id') = :id",
    { id: req.params.id },
    { fetchTypeHandler: metadata => metadata.dbType === oracle.DB_TYPE_CLOB ? { type: oracle.STRING } : undefined }
  );
  if (!rows.length) return res.status(404).json({ error: 'Kit order not found.' });
  res.json(JSON.parse(rows[0].DOCUMENT));
}));

router.get('/logistics', route(async (db, req, res) => {
  const { design = 'B' } = req.query;
  if (typeof design !== 'string' || design.length > 16) return res.status(400).json({ error: 'Choose a valid design.' });
  res.json(await query(db, `
    SELECT s.site_id, s.site_name, s.latitude, s.longitude, NVL(c.available, 0) AS available,
           NVL(c.reserved, 0) AS reserved,
           ROUND(SDO_GEOM.SDO_DISTANCE(s.location, t.location, 0.05, 'unit=KM'), 1) AS circuit_km
    FROM readiness_site s
    LEFT JOIN design_site_capacity c ON c.site_id = s.site_id AND c.design_id = :design
    CROSS JOIN (SELECT location FROM readiness_site WHERE site_id = 'TRACK') t
    ORDER BY circuit_km
  `, { design }));
}));

router.get('/logistics/nearest', route(async (db, req, res) => {
  const { site = '', design = '' } = req.query;
  if (typeof design !== 'string' || !/^[A-Z0-9-]{1,16}$/.test(design)
      || typeof site !== 'string' || !/^[A-Z0-9-]{1,16}$/.test(site)) {
    return res.status(400).json({ error: 'Choose a site and design.' });
  }
  res.json(await query(db, `
    SELECT s.site_id, s.site_name, c.available - c.reserved AS free_kits,
           ROUND(SDO_GEOM.SDO_DISTANCE(s.location, origin.location, 0.05, 'unit=KM'), 1) AS distance_km
    FROM design_site_capacity c JOIN readiness_site s ON s.site_id = c.site_id
    JOIN readiness_site origin ON origin.site_id = :site
    WHERE c.design_id = :design AND c.available > c.reserved AND s.site_id <> :site
    ORDER BY distance_km, site_id FETCH FIRST 3 ROWS ONLY
  `, { site, design }));
}));

router.get('/logistics/options', route(async (db, req, res) => {
  res.json(await query(db, `
    SELECT o.option_id, o.option_name, o.eta_hour, p.delivery_due_hour - o.eta_hour AS delivery_margin,
           o.free_kits, o.planning_status,
           ROUND(SDO_GEOM.SDO_DISTANCE(a.location, b.location, 0.05, 'unit=KM') +
                 SDO_GEOM.SDO_DISTANCE(b.location, c.location, 0.05, 'unit=KM'), 1) AS leg_km,
           CASE WHEN o.free_kits < p.kits_required THEN 'Insufficient capacity'
                WHEN o.eta_hour > p.delivery_due_hour THEN 'Late'
                ELSE 'Fits capacity and deadline' END AS outcome
    FROM kit_route_option o JOIN cooling_program p ON p.program_id = o.program_id
    JOIN readiness_site a ON a.site_id = o.origin_site
    JOIN readiness_site b ON b.site_id = o.inspection_site
    JOIN readiness_site c ON c.site_id = o.destination_site
    ORDER BY o.option_id
  `));
}));

router.get('/logistics/routes', route(async (db, req, res) => {
  res.json(await query(db, `
    SELECT o.order_id, o.order_status, o.outcome, r.stop_number, r.planned_hour, r.milestone,
           s.site_id, s.site_name, s.latitude, s.longitude
    FROM gold_kit_order o JOIN kit_route_stop r ON r.order_id = o.order_id
    JOIN readiness_site s ON s.site_id = r.site_id
    ORDER BY o.order_id, r.stop_number
  `));
}));

router.get('/logistics/zones', route(async (db, req, res) => {
  const result = await db.execute(`
    SELECT zone_id, site_id, zone_name, SDO_UTIL.TO_GEOJSON(boundary) AS geography
    FROM readiness_zone ORDER BY zone_id
  `, {}, { fetchTypeHandler: metadata => metadata.dbType === oracle.DB_TYPE_CLOB ? { type: oracle.STRING } : undefined });
  res.json({
    type: 'FeatureCollection',
    features: result.rows.map(row => ({
      type: 'Feature',
      geometry: JSON.parse(row.GEOGRAPHY),
      properties: { zoneId: row.ZONE_ID, siteId: row.SITE_ID, name: row.ZONE_NAME },
    })),
  });
}));

const horizons = Object.freeze({
  '1': ['ASTERION_FORECAST_1', 'ASTERION_RISK_1', 'future_c_1'],
  '5': ['ASTERION_THERMAL_FORECAST', 'ASTERION_THERMAL_RISK', 'future_c'],
  '10': ['ASTERION_FORECAST_10', 'ASTERION_RISK_10', 'future_c_10'],
});

router.get('/predictions', route(async (db, req, res) => {
  const { horizon = '5', session = 'T-203-AR-01' } = req.query;
  if (typeof horizon !== 'string' || !Object.hasOwn(horizons, horizon)) {
    return res.status(400).json({ error: 'Select a one-, five-, or ten-minute forecast horizon.' });
  }
  const holdouts = {
    'T-203-AR-01': ['T-203', 'AR-01'], 'T-203-AR-02': ['T-203', 'AR-02'],
    'R-236-AR-01': ['R-236', 'AR-01'], 'R-236-AR-02': ['R-236', 'AR-02'],
    'PREV-AR-02': ['PREV', 'AR-02'],
  };
  if (typeof session !== 'string' || !Object.hasOwn(holdouts, session)) {
    return res.status(400).json({ error: 'Select an evaluation session.' });
  }
  const [race, car] = holdouts[session];
  const marks = await query(db, `
    SELECT 1 FROM asterion_model_state m JOIN asterion_dataset_state d
      ON d.state_id = m.state_id AND d.changed_at = m.dataset_at
  `);
  if (!marks.length) return res.status(503).json({ error: 'Models are rebuilding or unavailable for the active dataset.' });
  const [forecast, risk, target] = horizons[horizon];
  const models = await query(db, `
    SELECT model_name, mining_function, algorithm
    FROM user_mining_models
    WHERE model_name IN (:forecast, :risk, 'ASTERION_THERMAL_REGIMES')
    ORDER BY model_name
  `, { forecast, risk });
  if (models.length !== 3) return res.status(503).json({ error: 'Train the Asterion Oracle Machine Learning models before opening predictions.' });
  const rows = await query(db, `
    SELECT elapsed_min, coolant_c, ${target} AS future_c, temp_limit_c,
      ROUND(PREDICTION(${forecast} USING elapsed_min, coolant_c, requested_power_pct, ambient_c, installed_design, rise_c), 1) AS predicted_c,
      ROUND(PREDICTION_PROBABILITY(${risk}, 'OVER_LIMIT' USING elapsed_min, coolant_c, requested_power_pct, ambient_c, installed_design, rise_c), 3) AS risk
    FROM thermal_model_features
    WHERE race_id = :race AND car_id = :car AND rise_c IS NOT NULL
    ORDER BY elapsed_min
  `, { race, car });
  const regimes = await query(db, `
    SELECT regime_id, COUNT(*) AS samples, ROUND(AVG(coolant_c), 1) AS mean_c,
           ROUND(AVG(requested_power_pct), 1) AS mean_power, ROUND(AVG(rise_c), 2) AS mean_rise
    FROM (
      SELECT coolant_c, requested_power_pct, rise_c,
        CLUSTER_ID(asterion_thermal_regimes USING coolant_c, requested_power_pct, rise_c) AS regime_id
      FROM thermal_model_features WHERE race_id = :race AND car_id = :car AND rise_c IS NOT NULL
    )
    GROUP BY regime_id ORDER BY mean_c DESC
  `, { race, car });
  res.json({ models, rows, regimes });
}));

module.exports = router;
