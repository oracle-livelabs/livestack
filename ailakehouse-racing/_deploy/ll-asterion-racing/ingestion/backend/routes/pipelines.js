const express = require('express');
const path = require('node:path');
const { readFile } = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const { getOsaStreamingStatus } = require('../lib/osa-streaming');
const { oracle, query, withConnection } = require('../config/db');

const router = express.Router();
router.use(express.json({ limit: '8kb' }));

const generator = process.env.SIGNAL_GENERATOR_URL;
const iceberg = process.env.ICEBERG_REST_CATALOG_URI || 'http://gravitino:' + (process.env.GRAVITINO_HTTP_PORT || 1525) + '/iceberg';
const oracleSource = {
  connectString: process.env.NETSUITE_DB_CONNECT_STRING,
  user: process.env.NETSUITE_DB_USER,
  password: process.env.NETSUITE_DB_PASSWORD,
};
const cdcAvailable = Object.values(oracleSource).every(Boolean);
if (process.env.CDC_SOURCE_WALLET_LOCATION) {
  Object.assign(oracleSource, {
    configDir: process.env.CDC_SOURCE_WALLET_LOCATION,
    walletLocation: process.env.CDC_SOURCE_WALLET_LOCATION,
    walletPassword: process.env.CDC_SOURCE_WALLET_PASSWORD,
  });
}
const unavailable = message => Object.assign(new Error(message), { status: 503 });

function route(handler) {
  return (req, res, next) => Promise.resolve().then(() => handler(req, res)).catch(next);
}

async function callService(base, path, options, label) {
  if (!base) throw unavailable(label + ' is not configured.');
  try {
    const response = await fetch(base.replace(/\/$/, '') + path, { ...options, signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await response.json();
  } catch (cause) {
    throw Object.assign(unavailable(label + ' is unavailable.'), { cause });
  }
}

router.get('/configuration', route(async (req, res) => {
  let discovered = {};
  const urlsFile = process.env.ASTERION_TOOL_URLS_FILE;
  if (urlsFile) {
    try {
      discovered = JSON.parse(await readFile(urlsFile, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  const ords = (process.env.ADB_DB_ACTIONS_URL || '').replace(/\/$/, '');
  const derived = ords ? {
    DATA_STUDIO_URL: ords + '/sql-developer',
    SQL_DEVELOPER_WEB_URL: ords + '/sql-developer',
    DB_ACTIONS_URL: ords,
    DB_ACTIONS_JSON_URL: ords,
    DATA_TRANSFORMS_URL: new URL('/odi/', ords).href,
  } : {};
  const toolUrl = name => process.env[name] || discovered[name] || derived[name] || null;
  res.json({
    dataStudio: toolUrl('DATA_STUDIO_URL'),
    dataTransforms: toolUrl('DATA_TRANSFORMS_URL'),
    bronzeFiles: process.env.BRONZE_DATA_PAR_URL || null,
    streamAnalytics: process.env.OSA_PUBLIC_URL || null,
    goldenGate: process.env.GOLDENGATE_PUBLIC_URL || null,
    catalog: process.env.ICEBERG_REST_PUBLIC_URL || null,
    topic: process.env.SIGNAL_KAFKA_TOPIC || 'asterion.telemetry.raw',
    schema: process.env.ORACLE_USER || 'PG',
    cdcAvailable,
    personaPolicy: (process.env.ENABLE_DATABASE_GOVERNANCE ?? String(process.env.ORACLE_USER === 'PG')) === 'true',
    tools: {
      'oracle-machine-learning': toolUrl('OML_URL'),
      'sql-developer-web': toolUrl('SQL_DEVELOPER_WEB_URL'),
      'db-actions-launchpad': toolUrl('DB_ACTIONS_URL'),
      'graph-studio': toolUrl('GRAPH_STUDIO_URL'),
      'spatial-studio': toolUrl('SPATIAL_STUDIO_URL'),
      'json': toolUrl('DB_ACTIONS_JSON_URL'),
      'data-studio-overview': toolUrl('DATA_STUDIO_URL'),
    },
  });
}));

router.get('/metadata', route(async (req, res) => {
  res.json(await withConnection(db => query(db, `
    SELECT table_name, table_type, comments
    FROM user_tab_comments
    WHERE table_name IN ('COOLING_DESIGN','THERMAL_NOTICE','RACE_SESSION','COOLING_KIT',
      'BRONZE_TELEMETRY_STREAM','BRONZE_SUPPLIER_CDC','SILVER_COOLING_DESIGN_LAB',
      'ENGINEERING_DOCUMENT_CHUNK','TEST_SESSION','KIT_INSPECTION','STAFFING_ASSIGNMENT','APPROVAL_EVENT',
      'GOLD_COOLING_WATCH','GOLD_TELEMETRY','GOLD_KIT_ORDER','GOLD_SUPPLIER_READINESS',
      'COOLING_DESIGN_DV','KIT_ORDER_DV','COOLING_DESIGN_READY')
    ORDER BY table_name
  `)));
}));

router.get('/lineage', route(async (req, res) => {
  const asset = req.query.asset;
  if (typeof asset !== 'string' || !/^[A-Z][A-Z0-9_]{0,127}$/.test(asset)) {
    return res.status(400).json({ error: 'Select a database asset from the catalog.' });
  }
  res.json(await withConnection(async db => {
    const [entry] = await query(db, 'SELECT table_name FROM user_tab_comments WHERE table_name = :asset', { asset });
    if (!entry) return { upstream: [], downstream: [] };
    return {
      upstream: await query(db, `
        SELECT DISTINCT name AS dependent, referenced_name AS source, referenced_type AS object_type, LEVEL AS hop
        FROM user_dependencies
        WHERE referenced_owner = USER
        START WITH name = :asset AND referenced_owner = USER
        CONNECT BY NOCYCLE PRIOR referenced_name = name AND PRIOR referenced_type = type AND referenced_owner = USER
        ORDER BY hop, dependent, source
      `, { asset }),
      downstream: await query(db, `
        SELECT DISTINCT name AS dependent, referenced_name AS source, type AS object_type, LEVEL AS hop
        FROM user_dependencies
        WHERE referenced_owner = USER
        START WITH referenced_name = :asset AND referenced_owner = USER
        CONNECT BY NOCYCLE PRIOR name = referenced_name AND PRIOR type = referenced_type AND referenced_owner = USER
        ORDER BY hop, dependent, source
      `, { asset }),
    };
  }));
}));

router.get('/governance', route(async (req, res) => {
  res.json(await withConnection(async db => ({
    privileges: await query(db, `
      SELECT table_name, privilege, COUNT(*) AS grants
      FROM user_tab_privs_made
      WHERE table_name IN ('COOLING_DESIGN','GOLD_TELEMETRY','GOLD_KIT_ORDER','KIT_ORDER','BRONZE_TELEMETRY_STREAM')
      GROUP BY table_name, privilege ORDER BY table_name, privilege
    `),
    policies: await query(db, `
      SELECT object_name, policy_name, enable
      FROM user_policies
      WHERE object_name IN ('COOLING_DESIGN','GOLD_TELEMETRY','GOLD_KIT_ORDER','KIT_ORDER','BRONZE_TELEMETRY_STREAM')
      ORDER BY object_name, policy_name
    `),
  })));
}));

router.get('/files/cooling-design', (req, res) => {
  res.download(path.join(__dirname, '../../demodata/bronze/cooling_design_raw.csv'), 'cooling_design_raw.csv');
});

router.get('/silver/designs', route(async (req, res) => {
  res.json(await withConnection(db => query(db, 'SELECT * FROM silver_cooling_design_lab ORDER BY design_id')));
}));

router.get('/stream/pipeline', route(async (req, res) => {
  try {
    res.json(await getOsaStreamingStatus());
  } catch (cause) {
    throw Object.assign(unavailable('Stream Analytics deployment status is unavailable.'), { cause });
  }
}));

router.get('/stream/status', route(async (req, res) => {
  res.json(await callService(generator, '/status', {}, 'The Kafka replay service'));
}));

router.post('/stream/:action', route(async (req, res) => {
  const { action } = req.params;
  if (!['start', 'stop', 'produce-once', 'topic'].includes(action)) return res.status(404).json({ error: 'Unknown replay operation.' });
  const { scenario } = req.query;
  if (scenario !== undefined && !['race', 'mixed', 'transitions'].includes(scenario)) {
    return res.status(400).json({ error: 'Choose a supported replay scenario.' });
  }
  const settings = scenario ? '?' + new URLSearchParams({ scenario }) : '';
  res.json(await callService(generator, '/' + action + settings, { method: 'POST' }, 'The Kafka replay service'));
}));

router.get('/stream/bronze', route(async (req, res) => {
  res.json(await withConnection(db => query(db, `
    SELECT t.* FROM bronze_telemetry_recipe t
    WHERE EXISTS (SELECT 1 FROM silver_stream_telemetry s WHERE s.event_id = t.event_id)
    ORDER BY t.landed_at DESC FETCH FIRST 30 ROWS ONLY
  `)));
}));

router.get('/cdc/status', route(async (req, res) => {
  const password = process.env.GOLDENGATE_ADMIN_PASSWORD;
  if (!password) return res.json({ configured: false, sourceConfigured: cdcAvailable });
  const username = process.env.GOLDENGATE_ADMIN_USER || 'studioadmin';
  const host = process.env.GOLDENGATE_RUNTIME_BASE_URL || 'http://goldengate-runtime:8080';
  const deployment = encodeURIComponent(process.env.GOLDENGATE_DEPLOYMENT || 'PeakGearCDC');
  const prefix = '/services/' + deployment + '/adminsrvr/v2/';
  const credentials = Buffer.from(username + ':' + password).toString('base64');
  const options = { headers: { Authorization: 'Basic ' + credentials } };
  const processes = await Promise.all(['extracts', 'replicats'].map(async kind => {
    const result = await callService(host, prefix + kind, options, 'The GoldenGate runtime');
    const items = result.items || result.response?.items || [];
    return items.map(row => ({ kind, name: row.name, state: row.status || row.state || 'Unknown', lag: row.lag ?? null }));
  }));
  res.json({ configured: true, sourceConfigured: cdcAvailable, processes: processes.flat() });
}));

router.get('/cdc/suppliers', route(async (req, res) => {
  res.json(await withConnection(db => query(db, `
    SELECT s.supplier_id, s.supplier_name, p.change_id, g.baseline_arrival_hour, g.arrival_hour, g.outcome
    FROM supplier_scenario s JOIN cooling_program p ON p.program_id = s.program_id
    JOIN gold_supplier_readiness g ON g.supplier_id = s.supplier_id
    ORDER BY CASE WHEN p.program_id = 'COOL-1' THEN 0 ELSE 1 END, p.change_id, s.supplier_name
  `)));
}));

router.get('/cdc/bronze', route(async (req, res) => {
  res.json(await withConnection(db => query(db, `
    SELECT * FROM bronze_supplier_cdc
    WHERE changed_at >= (SELECT SYS_EXTRACT_UTC(changed_at) FROM asterion_dataset_state WHERE state_id = 1)
    ORDER BY changed_at DESC FETCH FIRST 30 ROWS ONLY
  `)));
}));

async function saveSourceChange(req, res) {
  if (!cdcAvailable) throw unavailable('The GoldenGate operational source is not configured.');
  const { supplierId, arrivalHour, reason } = req.body || {};
  if (typeof supplierId !== 'string' || !/^[A-Z0-9-]{1,16}$/.test(supplierId)
    || !Number.isInteger(arrivalHour) || arrivalHour < 0 || arrivalHour > 720
    || typeof reason !== 'string' || !reason.trim() || reason.length > 500) {
    return res.status(400).json({ error: 'Enter a supplier, an arrival hour from 0 to 720, and a reason up to 500 characters.' });
  }
  const [supplier] = await withConnection(db => query(db,
    'SELECT supplier_id FROM supplier_scenario WHERE supplier_id = :supplierId', { supplierId }));
  if (!supplier) return res.status(400).json({ error: 'Select a supplier from the racing program.' });
  const existingId = req.params.id;
  if (existingId && !/^[0-9a-f-]{36}$/i.test(existingId)) return res.status(400).json({ error: 'Invalid source change ID.' });
  const updateId = existingId || randomUUID();
  const connection = await oracle.getConnection(oracleSource);
  try {
    connection.callTimeout = 15000;
    const statement = existingId ? `
      UPDATE supplier_shipment_update
      SET supplier_id = :supplierId, projected_arrival_hour = :arrivalHour, reason = :reason, changed_at = SYS_EXTRACT_UTC(SYSTIMESTAMP)
      WHERE update_id = :updateId
    ` : `
      INSERT INTO supplier_shipment_update (update_id, supplier_id, projected_arrival_hour, reason, changed_at)
      VALUES (:updateId, :supplierId, :arrivalHour, :reason, SYS_EXTRACT_UTC(SYSTIMESTAMP))
    `;
    const result = await connection.execute(statement,
      { updateId, supplierId, arrivalHour, reason: reason.trim() }, { autoCommit: true });
    if (!result.rowsAffected) return res.status(404).json({ error: 'Source change not found.' });
  } finally {
    await connection.close();
  }
  // Optional direct demo apply is for reservations without active replication.
  if (/^(1|true|yes|on)$/i.test(process.env.CUSTOMER_CDC_DEMO_APPLY || '')) {
    await withConnection(db => db.execute(`
      MERGE INTO bronze_supplier_cdc target
      USING (SELECT :updateId update_id, :supplierId supplier_id, :arrivalHour projected_arrival_hour,
                    :reason reason, SYS_EXTRACT_UTC(SYSTIMESTAMP) changed_at FROM dual) source
      ON (target.update_id = source.update_id)
      WHEN MATCHED THEN UPDATE SET target.supplier_id = source.supplier_id,
        target.projected_arrival_hour = source.projected_arrival_hour, target.reason = source.reason,
        target.changed_at = source.changed_at
      WHEN NOT MATCHED THEN INSERT (update_id, supplier_id, projected_arrival_hour, reason, changed_at)
        VALUES (source.update_id, source.supplier_id, source.projected_arrival_hour, source.reason, source.changed_at)
    `, { updateId, supplierId, arrivalHour, reason: reason.trim() }, { autoCommit: true }));
  }
  res.status(existingId ? 200 : 201).json({ updateId });
}

router.post('/cdc/change', route(saveSourceChange));
router.patch('/cdc/change/:id', route(saveSourceChange));

router.get('/catalog/:namespace', route(async (req, res) => {
  const { namespace } = req.params;
  if (!['bronze', 'gold'].includes(namespace)) return res.status(404).json({ error: 'Choose a workshop catalog namespace.' });
  const catalogNamespace = namespace === 'bronze' ? process.env.ICEBERG_SEED_NAMESPACE || namespace : namespace;
  const result = await callService(iceberg, '/v1/namespaces/' + encodeURIComponent(catalogNamespace) + '/tables',
    {}, 'The Iceberg REST catalog');
  res.json(result.identifiers || []);
}));

module.exports = router;
