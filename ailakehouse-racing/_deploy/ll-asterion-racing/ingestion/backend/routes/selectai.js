const express = require('express');
const router = express.Router();
const { randomUUID } = require('node:crypto');

// Only server-generated queries may be replayed. Keep reservation memory bounded.
const reviewedQueries = new Map();
function rememberQuery(question, result, user) {
  const id = randomUUID();
  if (reviewedQueries.size >= 256) reviewedQueries.delete(reviewedQueries.keys().next().value);
  reviewedQueries.set(id, { question, sql: result.sql, profile: result.profile, user, expires: Date.now() + 3600000 });
  return id;
}
const selectAiService = require('../lib/selectAiService');

function isUserQueryError(error) {
  if (error?.isUserQueryError) return true;
  return /Unable to generate|No SQL generated|Only SELECT or WITH|not allowed|unsupported tables|Use .* instead|Oracle equivalents|PostgreSQL syntax|valid Oracle SQL query/i.test(error.message || '');
}

router.get('/profiles', async (_req, res) => {
  try {
    return res.json(await selectAiService.getAvailableProfiles());
  } catch (err) {
    console.error('Select AI profile discovery failed:', err.message);
    return res.status(503).json({
      profiles: [],
      activeProfile: null,
      runtime: { available: false, runtime: 'unavailable', reason: 'profile_discovery_failed' },
      error: err.message,
    });
  }
});

async function handleQuestion(req, res, mode, timeoutMs) {
  const { queryId, showSql = true } = req.body;
  const user = req.get('X-Demo-User') || '';
  const reviewed = mode === 'runsql' && queryId !== undefined ? reviewedQueries.get(queryId) : null;
  if (queryId !== undefined && (!reviewed || reviewed.user !== user || reviewed.expires <= Date.now())) {
    return res.status(400).json({ error: 'This saved query is unavailable. Reuse the question to generate a fresh query.' });
  }
  const question = reviewed ? reviewed.question : req.body.question;
  if (typeof question !== 'string' || !question.trim()) {
    return res.status(400).json({ error: 'A question is required' });
  }

  const q = question.trim();
  const startTime = Date.now();
  const controller = new AbortController();
  const timeoutError = selectAiService.selectAiTimeout('request');
  const onClose = () => controller.abort(timeoutError);
  res.once('close', onClose);
  let timeout;
  try {
    const result = await Promise.race([
      selectAiService.runSelectAiQuestion(q, {
        mode,
        reviewed,
        showSql,
        maxRows: mode === 'showsql' ? 1 : 200,
        signal: controller.signal,
      }),
      new Promise((_, reject) => {
        timeout = setTimeout(() => {
          reject(timeoutError);
          controller.abort(timeoutError);
        }, timeoutMs);
      }),
    ]);

    const response = {
      question: q,
      elapsed: Date.now() - startTime,
      profile: result.profile,
      model: result.model,
      runtime: result.runtime,
      runtimeLabel: result.runtimeLabel,
      provider: result.provider,
      sql: result.sql,
      timings: result.timings,
    };
    if ((mode === 'narrate' || mode === 'showsql') && result.sql) {
      response.queryId = rememberQuery(q, result, user);
    }
    if (mode === 'runsql') {
      Object.assign(response, { columns: result.columns, rows: result.rows, rowCount: result.rowCount });
    } else if (mode !== 'showsql') {
      response.answer = result.answer;
    }
    return res.json(response);
  } catch (err) {
    if (res.destroyed) return;
    console.error(`Select AI ${mode} error:`, err.phase || 'request', err.code || '', err.message);
    return res.status(err.statusCode || (isUserQueryError(err) ? 400 : 500)).json({
      question: q,
      error: err.message,
      elapsed: Date.now() - startTime,
      profile: err.profile || null,
      model: err.model || null,
      runtime: err.runtime || 'select_ai',
      sql: err.sql || null,
      oracleError: err.oracleError || null,
    });
  } finally {
    clearTimeout(timeout);
    res.off('close', onClose);
  }
}

router.post('/chat', (req, res) => handleQuestion(req, res, 'narrate', 180000));
router.post('/chat-mode', (req, res) => handleQuestion(req, res, 'chat', 180000));
router.post('/showsql', (req, res) => handleQuestion(req, res, 'showsql', 150000));
router.post('/runsql', (req, res) => handleQuestion(req, res, 'runsql', 150000));

module.exports = router;
