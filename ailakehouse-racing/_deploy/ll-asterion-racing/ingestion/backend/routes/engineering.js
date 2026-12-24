const express = require('express');
const path = require('path');
const db = require('../config/database');

const router = express.Router();
const documents = new Set(['ENG-RPT-01.pdf', 'SPEC-B.pdf', 'TP-B-01.pdf']);

router.get('/documents/:name', (req, res) => {
  if (!documents.has(req.params.name)) return res.sendStatus(404);
  return res.sendFile(path.resolve(__dirname, '../../demodata/engineering', req.params.name));
});

router.get('/evidence', async (_req, res, next) => {
  try {
    const observation = await db.execute(`SELECT case_id, car_id, lap_no, pump_temp_c,
      limit_c, pressure_bar, flow_lph FROM aiel_pump_source
      WHERE case_id='ASTERION-R1' AND car_id='01' AND lap_no=46`);
    const simulations = await db.execute('SELECT design, source_id, peak_pct, added_kg FROM aiel_sims ORDER BY design');
    res.json({ observation: observation.rows[0] || null, simulations: simulations.rows });
  } catch (err) { next(err); }
});

router.get('/search', async (req, res, next) => {
  const query = req.query.q;
  if (typeof query !== 'string' || !query.trim() || query.length > 1000) {
    return res.status(400).json({ error: 'Enter an engineering question of up to 1000 characters.' });
  }
  try {
    const result = await db.execute(`SELECT doc_name, passage FROM aiel_engineering_docs
      WHERE embedding IS NOT NULL ORDER BY VECTOR_DISTANCE(embedding,
      VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING :query AS DATA), COSINE), doc_name
      FETCH FIRST 1 ROW ONLY`, { query: query.trim() });
    res.json(result.rows);
  } catch (err) { next(err); }
});

router.get('/dependencies', async (_req, res, next) => {
  try {
    const result = await db.execute(`SELECT * FROM GRAPH_TABLE(aiel_engineering_graph
      MATCH (a IS item)-[e IS dependency]->(b IS item)
      COLUMNS (a.name AS subject, e.relation AS relation, b.name AS target))
      ORDER BY subject, relation, target`);
    res.json(result.rows);
  } catch (err) { next(err); }
});

module.exports = router;
