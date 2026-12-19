const { randomUUID, timingSafeEqual } = require('node:crypto');
const express = require('express');
const multer = require('multer');
const { withConnection, query } = require('../config/db');
const { indexImages } = require('../lib/image-index');
const { asOperator } = require('../lib/session-persona');
const { baseline, replaceDataset, trainModels } = require('../../scripts/load');
const { mounted, mountSupplier, mountGlue, mountGateway, gatewayTypes } = require('../lib/source-catalogs');
const { makeArchive, readArchive } = require('../lib/dataset-bundle');

const { getDemoSetupStatus, retryDemoSetup } = require('../lib/demoSetupService');

const router = express.Router();
const upload = multer({ limits: { fileSize: 2 * 1024 * 1024, files: 1 } });

router.use((req, res, next) => {
  const secret = process.env.ASTERION_ADMIN_TOKEN;
  if (!secret) return res.status(503).json({ error: 'The workshop operator token is not configured.' });
  const expected = Buffer.from('Bearer ' + secret);
  const actual = Buffer.from(req.get('Authorization') || '');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return res.status(401).json({ error: 'Enter the workshop operator token.' });
  }
  next();
});

function action(work) {
  return (req, res, next) => Promise.resolve().then(() => work(req, res)).catch(next);
}

router.get('/setup/status', action(async (_req, res) => {
  res.json(await getDemoSetupStatus());
}));

router.post('/setup/retry', action(async (_req, res) => {
  const status = await getDemoSetupStatus();
  if (status.status === 'unavailable') return res.status(503).json(status);
  res.json(await retryDemoSetup());
}));

router.get('/readiness', action(async (req, res) => {
  const info = await asOperator(() => withConnection(async db => {
    const [counts] = await query(db, `
      SELECT (SELECT COUNT(*) FROM race_session) AS races,
             (SELECT COUNT(*) FROM telemetry_sample) AS baseline_samples,
             (SELECT COUNT(*) FROM cooling_design) AS designs,
             (SELECT COUNT(image_vector) FROM cooling_drawing) AS indexed_drawings,
             (SELECT COUNT(*) FROM silver_stream_telemetry) AS stream_events,
             (SELECT COUNT(*) FROM bronze_supplier_cdc
              WHERE changed_at >= (SELECT SYS_EXTRACT_UTC(changed_at) FROM asterion_dataset_state
                                   WHERE state_id = 1)) AS supplier_updates
      FROM dual
    `);
    return counts;
  }));
  res.json(info);
}));

router.post('/index-drawings', action(async (req, res) => {
  const indexed = await asOperator(() => indexImages({ rebuild: true }));
  res.json({ indexed });
}));

router.get('/catalogs', action(async (req, res) => {
  res.json(await asOperator(() => withConnection(mounted)));
}));

router.post('/catalogs/:source', action(async (req, res) => {
  const { source } = req.params;
  const mount = source === 'supplier' ? mountSupplier : source === 'glue' ? mountGlue : Object.hasOwn(gatewayTypes, source) ? db => mountGateway(db, source) : null;
  if (!mount) return res.status(404).json({ error: 'Choose a supported racing catalog source.' });
  res.json(await asOperator(() => withConnection(mount)));
}));

router.get('/dataset/template', action(async (req, res) => {
  res.attachment('asterion-dataset.zip').send(makeArchive(await baseline()));
}));

function bundle(req) {
  try {
    return readArchive(req.file?.buffer);
  } catch (cause) {
    throw Object.assign(new Error('Dataset ZIP rejected. ' + cause.message), { status: 400 });
  }
}

router.post('/dataset/validate', upload.single('file'), action(async (req, res) => {
  const data = bundle(req);
  res.json({ counts: data.counts });
}));

const interrupted = `UPDATE asterion_dataset_job
  SET status = 'failed', finished_at = SYSTIMESTAMP, error = 'The previous worker stopped. Retry the dataset operation.'
  WHERE status = 'running'`;

async function resetService(url, endpoint, method, ignoreMissing = false) {
  if (!url) return;
  const result = await fetch(url.replace(/\/$/, '') + endpoint, { method, signal: AbortSignal.timeout(15000) });
  if (!result.ok && !(ignoreMissing && result.status === 404)) {
    throw new Error('Workshop service reset failed (' + result.status + ').');
  }
}

function startJob(dataset, operation) {
  const id = randomUUID();
  return new Promise((resolve, reject) => {
    void asOperator(() => withConnection(async guard => {
      try {
        await guard.execute('LOCK TABLE asterion_dataset_guard IN EXCLUSIVE MODE NOWAIT');
      } catch (error) {
        if (error.errorNum === 54) {
          throw Object.assign(new Error('A dataset load is already running.'), { status: 409 });
        }
        throw error;
      }
      await withConnection(async db => {
        await db.execute(interrupted);
        await db.execute(`INSERT INTO asterion_dataset_job (job_id, operation, status)
          VALUES (:id, :operation, 'running')`, { id, operation });
        await db.commit();
        resolve({ id, operation, status: 'running' });
        let committed = false;
        try {
          const profiles = (process.env.COMPOSE_PROFILES || '').split(',');
          if (profiles.includes('streaming') || process.env.OSA_PUBLIC_URL) {
            await resetService(process.env.SIGNAL_GENERATOR_URL, '/reset', 'POST');
          }
          const previouslyTrained = await query(db,
            "SELECT 1 FROM user_mining_models WHERE model_name = 'ASTERION_THERMAL_FORECAST'");
          await replaceDataset(db, dataset, operation === 'import' ? 'import' : 'baseline');
          if (process.env.ASTERION_INDEX_DATASET_DRAWINGS !== 'false') await indexImages({ db });
          await db.commit();
          committed = true;
          const [iceberg] = await query(db, `
            SELECT 1 FROM user_external_tables WHERE table_name = 'BRONZE_COOLING_DESIGN_ICEBERG'
          `);
          if (iceberg) await resetService(process.env.ICEBERG_REST_CATALOG_URI ||
            'http://gravitino:' + (process.env.GRAVITINO_HTTP_PORT || 1525) + '/iceberg',
            '/v1/namespaces/gold/tables/cooling_design_ready?purgeRequested=false', 'DELETE', true);
          if (process.env.ASTERION_TRAIN_MODELS === 'true' || previouslyTrained.length) await trainModels(db);
          await db.execute(`UPDATE asterion_dataset_job SET status = 'complete', finished_at = SYSTIMESTAMP
            WHERE job_id = :id`, { id }, { autoCommit: true });
        } catch (error) {
          await db.rollback();
          await db.execute(`UPDATE asterion_dataset_job SET status = 'failed', finished_at = SYSTIMESTAMP,
            error = :failure WHERE job_id = :id AND status = 'running'`,
          {
            id,
            failure: committed
              ? 'Oracle data was replaced. A derived service could not be reset or rebuilt. Retry the dataset operation.'
              : 'Oracle rolled back the dataset replacement. Verify the configured services and retry.',
          }, { autoCommit: true });
          console.error('Dataset replacement failed:', error.code || error.name);
        }
      });
    })).catch(reject);
  });
}

router.get('/dataset/jobs', action(async (_req, res) => {
  const history = await asOperator(() => withConnection(db => query(db, `
    SELECT job_id AS id, operation, status, started_at, finished_at, error
    FROM asterion_dataset_job ORDER BY started_at DESC FETCH FIRST 10 ROWS ONLY
  `)));
  res.json(history);
}));

router.get('/dataset/jobs/:id', action(async (req, res) => {
  const job = await asOperator(() => withConnection(async db => {
    try {
      await db.execute('LOCK TABLE asterion_dataset_guard IN EXCLUSIVE MODE NOWAIT');
      await db.execute(interrupted, {}, { autoCommit: true });
    } catch (error) {
      if (error.errorNum !== 54) throw error;
    }
    const [row] = await query(db, `SELECT job_id AS id, operation, status, started_at, finished_at, error
      FROM asterion_dataset_job WHERE job_id = :id`, { id: req.params.id });
    return row;
  }));
  if (!job) return res.status(404).json({ error: 'Dataset job not found.' });
  res.json(job);
}));

router.get('/dataset/state', action(async (_req, res) => {
  const [state] = await asOperator(() => withConnection(db => query(db,
    'SELECT source, changed_at FROM asterion_dataset_state WHERE state_id = 1')));
  res.json(state || { source: 'baseline' });
}));

router.post('/dataset/import', upload.single('file'), action(async (req, res) => {
  res.status(202).json(await startJob(bundle(req), 'import'));
}));

for (const operation of ['restore', 'reset']) {
  router.post('/dataset/' + operation, action(async (_req, res) => {
    res.status(202).json(await startJob(await baseline(), operation));
  }));
}

module.exports = router;
