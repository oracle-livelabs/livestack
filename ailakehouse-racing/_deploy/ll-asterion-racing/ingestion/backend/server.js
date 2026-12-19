const path = require('node:path');
const { getDemoSetupStatus } = require('./lib/demoSetupService');
const express = require('express');
const multer = require('multer');
const { initialize, withConnection } = require('./config/db');
const dashboard = require('./routes/dashboard');
const { personaMiddleware } = require('./lib/session-persona');
const { scheduleOsaStreamingDeploymentSetup } = require('./lib/osa-streaming');
const { indexImages } = require('./lib/image-index');

function scheduleImageIndexWarmup(attempt = 1) {
  setTimeout(async () => {
    try {
      const indexed = await indexImages();
      console.log(`Asterion image index ready. Indexed ${indexed} new drawings.`);
    } catch (error) {
      console.warn(`Asterion image index warmup attempt ${attempt}/12 failed:`, error.message);
      if (attempt < 12) scheduleImageIndexWarmup(attempt + 1);
    }
  }, attempt === 1 ? 5000 : 15000).unref();
}

async function main() {
  const pool = await initialize();
  const app = express();
  app.disable('x-powered-by');
  app.get(['/api/health', '/api/ready'], async (req, res) => {
    if (req.path === '/api/ready' && (await getDemoSetupStatus()).status !== 'ready') {
      return res.status(503).json({ status: 'initializing' });
    }
    try {
      await withConnection(db => db.execute('SELECT 1 FROM dual'));
      res.json({ status: 'healthy', database: 'connected' });
    } catch (error) {
      console.error('Oracle health check failed:', error);
      res.status(503).json({ status: 'unavailable', database: 'unavailable' });
    }
  });
  app.use('/api', personaMiddleware);
  app.use('/api/dashboard', dashboard);
  app.use('/api/operations', require('./routes/operations'));
  app.use('/api/ai', require('./routes/ai'));
  app.use('/api/pipelines', require('./routes/pipelines'));
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
  const frontend = path.resolve(__dirname, '../frontend/dist');
  app.use(express.static(frontend));
  app.get('*', (req, res) => res.sendFile(path.join(frontend, 'index.html')));
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error instanceof multer.MulterError ? 400 : error.status || 500;
    console.error(error);
    res.status(status).json({ error: status < 500 || status === 503
      ? error.message : 'The data service is unavailable. Check the application logs.' });
  });
  const port = Number(process.env.PORT || 3001);
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Asterion Racing listening on port ${port}`);
    require('../scripts/setup-cdc').schedule();
    if (process.env.OSA_SETUP_OWNER !== 'gen2') scheduleOsaStreamingDeploymentSetup();
    if (process.env.WEBSHOP_IMAGE_INDEX_WARMUP === 'true') scheduleImageIndexWarmup();
  });
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, () => server.close(() => pool.close(5).catch(console.error)));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
