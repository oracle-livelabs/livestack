const fs = require('node:fs/promises');
const path = require('node:path');
const { initialize, withConnection } = require('../backend/config/db');

const root = path.join(__dirname, '..');

async function runSql(connection, file, binds) {
  const sql = await fs.readFile(path.join(root, 'db/schema', file), 'utf8');
  for (const statement of sql.split(/^\s*\/\s*$/m).map(text => text.trim()).filter(Boolean)) {
    try {
      await connection.execute(statement, binds);
    } catch (error) {
      const table = /^CREATE TABLE (\w+)/i.exec(statement);
      const graph = /^CREATE PROPERTY GRAPH (\w+)/i.exec(statement);
      if (error.errorNum !== 955 || (!table && !graph)) throw error;
      const result = await connection.execute(
        'SELECT 1 FROM user_objects WHERE object_name = :name AND object_type = :kind',
        { name: (table || graph)[1].toUpperCase(), kind: table ? 'TABLE' : 'PROPERTY GRAPH' }
      );
      if (!result.rows.length) throw error;
    }
  }
}

const tables = {
  race_session: 'race_id race_name phase race_offset_hours ambient_c temp_limit_c',
  engineering_document: 'document_id title body',
  cooling_design: 'design_id design_name family added_kg description drawing_path document_id',
  simulation_run: 'run_id design_id race_id peak_c run_status evidence_label',
  readiness_site: 'site_id site_name latitude longitude location',
  design_site_capacity: 'capacity_id design_id site_id available reserved',
  design_requirement: 'requirement_id requirement_type requirement_name document_id',
  design_requires: 'design_id requirement_id',
  cooling_program: 'program_id design_id change_id sourcing_status kits_required delivery_due_hour budget_usd',
  supplier_scenario: 'supplier_id program_id supplier_name package_usd arrival_hour qualified additional_staff',
  kit_order: 'order_id program_id supplier_id order_status',
  kit_order_line: 'line_id order_id cost_type quantity unit_cost_usd',
  kit_route_stop: 'stop_id order_id site_id stop_number milestone planned_hour',
  cooling_kit: 'kit_id program_id mounting_status leak_status release_status delivery_status installation_status track_check_status',
  test_session: 'session_id race_id car_id design_id circuit conditions',
  requirement_source: 'requirement_id document_id',
  workshop_staff: 'staff_id staff_name qualifications eligibility',
  staffing_assignment: 'assignment_id program_id staff_id role_name approval_status',
  kit_inspection: 'inspection_id kit_id test_name outcome measured_value unit reviewer_id',
  approval_event: 'approval_id program_id order_id approval_type outcome reviewer_id decision_hour',
  kit_route_option: 'option_id program_id option_name origin_site inspection_site destination_site eta_hour free_kits planning_status',
  cooling_drawing: 'drawing_id design_id drawing_title drawing_kind drawing_path',
  supplier_history: 'update_id supplier_id projected_arrival_hour reason changed_at',
};

const optionalTables = new Set(['test_session', 'requirement_source', 'workshop_staff',
  'staffing_assignment', 'kit_inspection', 'approval_event', 'kit_route_option', 'cooling_drawing', 'supplier_history']);
const compositeKeys = { design_requires: 'requirement_id', requirement_source: 'document_id' };

function documentChunks(body) {
  const chunks = [];
  let section = 'Overview';
  let paragraphs = [];
  function flush() {
    const passage = paragraphs.join(' ').trim();
    if (passage) {
      const words = passage.split(/\s+/);
      let part = '';
      for (const word of words) {
        if (part && part.length + word.length + 1 > 850) {
          chunks.push({ section, passage: part });
          part = '';
        }
        part += (part ? ' ' : '') + word.slice(0, 850);
      }
      if (part) chunks.push({ section, passage: part });
    }
    paragraphs = [];
  }
  for (const line of body.split(/\r?\n/)) {
    const heading = /^#{1,6}\s+(.+)/.exec(line);
    if (heading) {
      flush();
      section = heading[1].slice(0, 160);
    } else if (line.trim()) {
      paragraphs.push(line.trim());
    } else {
      flush();
    }
  }
  flush();
  return chunks;
}

async function baseline() {
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'demodata/bronze/racing.json')));
  const documents = new Map();
  for (const [, , file] of manifest.engineering_document) {
    documents.set(file, await fs.readFile(path.join(root, 'demodata/engineering', file), 'utf8'));
  }
  const telemetry = await fs.readFile(path.join(root, 'demodata/bronze/telemetry.jsonl'), 'utf8');
  return { manifest, documents, telemetry };
}

async function seed(connection, { manifest, documents }) {
  for (const [table, fieldList] of Object.entries(tables)) {
    const fields = fieldList.split(' ');
    const values = fields.map(field => {
      if (field === 'location') return 'SDO_GEOMETRY(2001, 4326, SDO_POINT_TYPE(:longitude, :latitude, NULL), NULL, NULL)';
      if (field === 'changed_at') return "TO_TIMESTAMP(:changed_at, 'YYYY-MM-DD HH24:MI:SS')";
      return ':' + field;
    });
    const keyColumns = [fields[0], compositeKeys[table]].filter(Boolean);
    const key = keyColumns.map(field => 't.' + field + ' = :' + field).join(' AND ');
    for (const row of manifest[table] || []) {
      const data = table === 'engineering_document'
        ? [row[0], row[1], documents.get(row[2])]
        : row;
      await connection.execute(
        `INSERT INTO ${table} (${fields}) SELECT ${values} FROM dual
          WHERE NOT EXISTS (SELECT 1 FROM ${table} t WHERE ${key})`,
        Object.fromEntries(data.map((value, index) => [fields[index], value]))
      );
    }
  }
  return manifest;
}

async function seedTelemetry(connection, telemetry) {
  const events = telemetry.trim().split('\n').filter(Boolean)
    .map(payload => ({ event_id: JSON.parse(payload).eventId, payload }));
  if (!events.length) return;
  await connection.executeMany(
    `INSERT INTO bronze_race_event(event_id, payload)
     SELECT :event_id, JSON(:payload) FROM dual
     WHERE NOT EXISTS (SELECT 1 FROM bronze_race_event WHERE event_id = :event_id)`,
    events
  );
}

async function loadDataset(connection, bundle) {
  const manifest = await seed(connection, bundle);
  await seedTelemetry(connection, bundle.telemetry);
  await runSql(connection, '03_prepare.sql');
  if (!manifest.cooling_drawing?.length) {
    await connection.execute(`
      INSERT INTO cooling_drawing (drawing_id, design_id, drawing_title, drawing_kind, drawing_path)
      SELECT design_id || '-MAIN', design_id, design_name, 'Assembly', drawing_path FROM cooling_design
    `);
  }
  for (const notice of manifest.thermal_notice) {
    const names = ['id', 'race', 'event', 'document', 'severity', 'type', 'title', 'detail'];
    await connection.execute(
      `INSERT INTO thermal_notice (notice_id, race_id, event_id, document_id, severity, notice_type, title, detail)
       SELECT :id, :race, :event, :document, :severity, :type, :title, :detail FROM dual
       WHERE NOT EXISTS (SELECT 1 FROM thermal_notice WHERE notice_id = :id)`,
      Object.fromEntries(names.map((key, index) => [key, notice[index]]))
    );
  }
  await indexDocuments(connection, manifest.engineering_document, bundle.documents);
  await runSql(connection, '05_prepare_operations.sql');
  if ((process.env.ENABLE_DATABASE_GOVERNANCE ?? String(process.env.ORACLE_USER === 'PG')) === 'true') await runSql(connection, '11_scope_seed.sql');
}

async function indexDocuments(connection, entries, documents) {
  for (const [documentId, title, file] of entries) {
    const chunks = documentChunks(documents.get(file));
    if (chunks.length) await connection.executeMany(`
      INSERT INTO engineering_document_chunk (document_id, chunk_number, section_title, passage, embedding)
      SELECT :documentId, :number, :section, :passage,
        VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING (:title || ' ' || :section || ' ' || :passage) AS DATA)
      FROM dual
      WHERE NOT EXISTS (
        SELECT 1 FROM engineering_document_chunk
        WHERE document_id = :documentId AND chunk_number = :number
      )
    `, chunks.map((chunk, index) => ({ ...chunk, documentId, title, number: index + 1 })));
  }
}

async function replaceDataset(connection, bundle, source) {
  const policyTable = await connection.execute(
    "SELECT 1 FROM user_tables WHERE table_name = 'WORKSHOP_ORDER_ACCESS'");
  if (policyTable.rows.length) await connection.execute('DELETE FROM workshop_order_access');
  await connection.execute('DELETE FROM bronze_telemetry_stream');
  const dependents = ['operations_agent_run', 'silver_cooling_design_lab', 'readiness_zone',
    'engineering_document_chunk', 'thermal_notice', 'telemetry_sample', 'bronze_race_event'];
  for (const table of [...dependents, ...Object.keys(tables).reverse()]) {
    await connection.execute(`DELETE FROM ${table}`);
  }
  await loadDataset(connection, bundle);
  await connection.execute(`
    MERGE INTO asterion_dataset_state d USING (SELECT 1 state_id FROM dual) s
    ON (d.state_id = s.state_id)
    WHEN MATCHED THEN UPDATE SET d.source = :source, d.changed_at = SYSTIMESTAMP
    WHEN NOT MATCHED THEN INSERT (state_id, source) VALUES (s.state_id, :source)
  `, { source });
}

async function main() {
  const pool = await initialize();
  try {
    await withConnection(async connection => {
      if (process.argv.includes('--verify')) {
        for (const table of ['ASTERION_DATASET_STATE', 'GOLD_TELEMETRY', 'ENGINEERING_DOCUMENT_CHUNK',
          'AIEL_SIMS', 'AIEL_REQUIREMENTS']) {
          const { rows } = await connection.execute('SELECT 1 FROM ' + table + ' WHERE ROWNUM = 1');
          if (rows.length !== 1) throw new Error('The preconfigured Asterion schema is missing data in ' + table);
        }
        // The learner creates AIEL_PUMP_LAPS, and the prepared flow populates AIEL_PUMP_SOURCE.
        await connection.execute('SELECT COUNT(*) FROM AIEL_PUMP_SOURCE');
        console.log('The preconfigured Asterion database passed the baseline checks.');
        return;
      }
      if (process.argv.includes('--train-only')) {
        await ensurePredictionModels(connection);
        console.log('Asterion cooling predictions are ready.');
        return;
      }
      if (process.argv.includes('--schema')) {
        await runSql(connection, '01_bronze_silver_gold.sql');
      }
      await runSql(connection, '04_operations.sql');
      await runSql(connection, '08_ingestion.sql');
      await runSql(connection, '09_served_ingestion.sql');
      await runSql(connection, '12_foundation.sql');
      await runSql(connection, '13_foundation_seed.sql');
      if ((process.env.ENABLE_DATABASE_GOVERNANCE ?? String(process.env.ORACLE_USER === 'PG')) === 'true') await runSql(connection, '10_security.sql');
      await runSql(connection, '02_models.sql', { model_url: process.env.ONNX_MODEL_URL || null });
      const active = await connection.execute('SELECT source FROM asterion_dataset_state WHERE state_id = 1');
      if (!active.rows.length) {
        await loadDataset(connection, await baseline());
        await connection.execute("INSERT INTO asterion_dataset_state (state_id, source) VALUES (1, 'baseline')");
      } else if (active.rows[0].SOURCE === 'baseline') {
        const { manifest, documents } = await baseline();
        const entries = manifest.engineering_document.filter(([id]) =>
          ['ENG-RPT-01', 'SPEC-B', 'TP-B-01'].includes(id));
        await seed(connection, { manifest: { engineering_document: entries }, documents });
        await indexDocuments(connection, entries, documents);
      }
      await connection.commit();
      if (process.argv.includes('--models')) await ensurePredictionModels(connection);
      console.log('Asterion Bronze, Silver and Gold data is ready.');
    });
  } finally {
    await pool.close();
  }
}

if (require.main === module) main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

async function ensurePredictionModels(connection) {
  const ready = await connection.execute(`
    SELECT 1 FROM asterion_model_state m JOIN asterion_dataset_state d
      ON d.state_id = m.state_id AND d.changed_at = m.dataset_at
  `);
  if (!ready.rows.length) await trainModels(connection);
}

async function trainModels(connection) {
  // OML DDL runs after the dataset transaction. A failed rebuild leaves the model marker stale.
  await connection.execute('DELETE FROM asterion_model_state');
  await connection.commit();
  const timeout = connection.callTimeout;
  connection.callTimeout = 120000;
  try {
    await runSql(connection, '07_predictions.sql');
  } finally {
    connection.callTimeout = timeout;
  }
  await connection.execute(`
    INSERT INTO asterion_model_state (state_id, dataset_at)
    SELECT state_id, changed_at FROM asterion_dataset_state WHERE state_id = 1
  `);
  await connection.commit();
}

module.exports = { baseline, loadDataset, replaceDataset, trainModels, tables, optionalTables, compositeKeys, documentChunks };
