const express = require('express');
const { randomUUID } = require('node:crypto');
const { currentPersona } = require('../lib/session-persona');
const { oracle, withConnection, query } = require('../config/db');

const { validateGeneratedSql } = require('../lib/select-ai-query');

const router = express.Router();
router.use(express.json({ limit: '16kb' }));
const profile = process.env.OCI_AI_PROFILE_NAME || 'PG_GENAI_PROFILE';
const team = 'ASTERION_COOLING_TEAM';
const foundationTeam = 'AIEL_FOUNDATION_TEAM';
const orderTeam = 'ASTERION_ORDER_ASSIST_TEAM';
const profileNames = [...new Set([profile, ...(process.env.SELECT_AI_PROFILES || '').split(',')
  .map(value => value.trim().toUpperCase()).filter(value => /^[A-Z][A-Z0-9_]{0,127}$/.test(value))])].slice(0, 8);
const orderConversations = new Map();
const sessionTtl = 30 * 60 * 1000;
const clob = metadata => metadata.dbType === oracle.DB_TYPE_CLOB ? { type: oracle.STRING } : undefined;

function route(handler) {
  return (req, res, next) => withConnection(db => handler(db, req, res)).catch(next);
}

function getPrompt(req) {
  const prompt = req.body?.prompt;
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2500) {
    throw Object.assign(new Error('Enter a question between 1 and 2,500 characters.'), { status: 400 });
  }
  return prompt.trim();
}

async function configured(db, sql, binds) {
  try {
    return Boolean((await query(db, sql, binds)).length);
  } catch (error) {
    if (error.errorNum === 942) return false;
    throw error;
  }
}

const profileReady = (db, profile) => configured(db, "SELECT 1 FROM user_cloud_ai_profiles WHERE profile_name = :profile AND status = 'ENABLED'", { profile });
const teamReady = (db, team) => configured(db, "SELECT 1 FROM user_ai_agent_teams WHERE team_name = :team AND status = 'ENABLED'", { team });

router.get('/status', route(async (db, req, res) => {
  const profiles = [];
  for (const name of profileNames) {
    if (await profileReady(db, name)) profiles.push(name);
  }
  res.json({ profile, profiles, team, profileReady: profiles.includes(profile),
    teamReady: await teamReady(db, team), foundationTeamReady: await teamReady(db, foundationTeam), orderTeamReady: await teamReady(db, orderTeam) });
}));

router.post('/ask', route(async (db, req, res) => {
  const prompt = getPrompt(req);
  const { action, profile: selected = profile } = req.body;
  if (!profileNames.includes(selected)) return res.status(400).json({ error: 'Choose a configured Asterion profile.' });
  if (!['narrate', 'showsql', 'runsql', 'chat'].includes(action)) {
    return res.status(400).json({ error: 'Choose a supported Select AI action.' });
  }
  if (!(await profileReady(db, selected))) return res.status(503).json({ error: 'The Asterion Select AI profile is not enabled in this database.' });
  db.callTimeout = 150000;
  if (action === 'chat') return res.json({ action, answer: await generate(db, prompt, 'chat', selected) });
  const draft = await generate(db, prompt, 'showsql', selected);
  const validation = validateGeneratedSql(draft);
  if (!validation.ok) return res.status(422).json({ error: validation.reason });
  const { sql } = validation;
  if (action === 'showsql') return res.json({ action, sql });
  if (action === 'runsql') {
    await db.rollback();
    await db.execute('SET TRANSACTION READ ONLY');
    try {
      const result = await db.execute(sql, {}, { maxRows: 201 });
      return res.json({
        action, sql, rows: result.rows.slice(0, 200),
        columns: result.metaData.map(column => column.name), truncated: result.rows.length > 200,
      });
    } finally {
      await db.rollback();
    }
  }
  res.json({ action, sql, answer: await generate(db, prompt, 'narrate', selected) });
}));

async function generate(db, prompt, action, profile) {
  const result = await db.execute(
    'SELECT DBMS_CLOUD_AI.GENERATE(prompt => :prompt, profile_name => :profile, action => :action) AS response FROM dual',
    { prompt, profile, action }, { fetchTypeHandler: clob }
  );
  return result.rows[0]?.RESPONSE;
}

async function runStructuredTool(db, tool, input) {
  const result = await db.execute(
    'SELECT DBMS_CLOUD_AI_AGENT.RUN_TOOL(:tool, :input) AS response FROM dual',
    { tool, input: JSON.stringify(input) }, { fetchTypeHandler: clob }
  );
  const envelope = JSON.parse(result.rows[0].RESPONSE);
  if (envelope.status !== 'success' || typeof envelope.result !== 'string') {
    throw Object.assign(new Error('The evidence tool did not return a successful response.'), { status: 502 });
  }
  return JSON.parse(envelope.result);
}

router.get('/kit-order-evidence/:id', route(async (db, req, res) => {
  const tool = 'ASTERION_ORDER_EVIDENCE';
  const available = await configured(db, "SELECT 1 FROM user_ai_agent_tools WHERE tool_name = :tool AND status = 'ENABLED'", { tool });
  if (!available) return res.status(503).json({ error: 'The native Asterion order evidence tool is not enabled.' });
  const evidence = await runStructuredTool(db, tool, { P_ORDER_ID: req.params.id });
  if (evidence.status === 'not_found') return res.status(404).json({ error: 'Kit order not found.' });
  res.json(evidence);
}));

async function nativeTeam(db, teamName, prompt, conversationId) {
  db.callTimeout = 150000;
  const result = await db.execute(
    `BEGIN
       :result := DBMS_CLOUD_AI_AGENT.RUN_TEAM(team_name => :teamName, user_prompt => :prompt, params => :params);
     END;`,
    { result: { dir: oracle.BIND_OUT, type: oracle.CLOB }, teamName, prompt,
      params: JSON.stringify({ conversation_id: conversationId }) }
  );
  const answer = await result.outBinds.result?.getData();
  if (!answer) throw new Error('Select AI Agent returned an empty response.');
  return answer;
}

router.post('/order-chat', route(async (db, req, res) => {
  const prompt = getPrompt(req);
  const { orderId, sessionId } = req.body;
  if (typeof orderId !== 'string' || !/^[A-Z0-9-]{1,20}$/.test(orderId)) {
    return res.status(400).json({ error: 'Select a kit order.' });
  }
  const [order] = await query(db, 'SELECT order_id FROM gold_kit_order WHERE order_id = :orderId', { orderId });
  if (!order) return res.status(404).json({ error: 'Kit order is outside the current workspace.' });
  if (!(await teamReady(db, orderTeam))) return res.status(503).json({ error: 'The native order assistant is not enabled.' });

  const now = Date.now();
  for (const [id, session] of orderConversations) {
    if (session.expires <= now && !session.running) orderConversations.delete(id);
  }
  const id = sessionId || randomUUID();
  let session = orderConversations.get(id);
  const persona = currentPersona();
  if (sessionId && (!session || session.orderId !== orderId || session.persona !== persona)) {
    return res.status(404).json({ error: 'Start a new conversation for this order and persona.' });
  }
  if (!session) {
    if (orderConversations.size >= 100) return res.status(503).json({ error: 'The order assistant is busy. Try again later.' });
    session = { orderId, persona, expires: now + sessionTtl };
    orderConversations.set(id, session);
  }
  if (session.running) return res.status(409).json({ error: 'Wait for the current answer before sending another question.' });
  session.running = true;
  try {
    if (!session.nativeId) {
      const [{ conversation_id }] = await query(db, 'SELECT DBMS_CLOUD_AI.CREATE_CONVERSATION() AS conversation_id FROM dual');
      session.nativeId = conversation_id;
    }
    const answer = await nativeTeam(db, orderTeam,
      'Selected workshop order: ' + orderId + '\nQuestion: ' + prompt, session.nativeId);
    session.expires = Date.now() + sessionTtl;
    res.json({ sessionId: id, answer });
  } finally {
    session.running = false;
  }
}));

router.get('/agent-history', route(async (db, req, res) => {
  res.json(await query(db, `
    SELECT run_id, conversation_id, recorded_at, DBMS_LOB.SUBSTR(response, 500, 1) AS preview
    FROM operations_agent_run ORDER BY run_id DESC FETCH FIRST 20 ROWS ONLY
  `));
}));

async function runRacingTeam(db, prompt, team) {
  if (!(await teamReady(db, team))) {
    throw Object.assign(new Error('The selected Asterion agent team is not enabled in this database.'), { status: 503 });
  }
  const [{ conversation_id }] = await query(db, 'SELECT DBMS_CLOUD_AI.CREATE_CONVERSATION() AS conversation_id FROM dual');
  const answer = await nativeTeam(db, team, prompt, conversation_id);
  const tools = await query(db, `
    SELECT h.tool_name, h.start_date, DBMS_LOB.SUBSTR(h.output, 500, 1) AS result_preview
    FROM user_ai_agent_tool_history h
    WHERE h.team_exec_id = (
      SELECT team_exec_id FROM user_ai_agent_team_history
      WHERE team_name = :team AND conversation_id = :conversation_id
      ORDER BY start_date DESC FETCH FIRST 1 ROW ONLY
    ) ORDER BY h.start_date
  `, { team, conversation_id });
  if (team !== foundationTeam) {
    await db.execute('INSERT INTO operations_agent_run (conversation_id, response) VALUES (:conversation_id, :answer)',
      { conversation_id, answer: { type: oracle.CLOB, val: answer } }, { autoCommit: true });
  }
  return { answer, tools, conversation_id, runtime: 'team' };
}

router.post('/foundation-agent', route(async (db, req, res) => {
  res.json(await runRacingTeam(db, getPrompt(req), foundationTeam));
}));

router.post('/agent', (req, res, next) => Promise.resolve().then(async () => {
  const prompt = getPrompt(req);
  try {
    res.json(await withConnection(db => runRacingTeam(db, prompt, team)));
  } catch (error) {
    if (!/NJS-040|NJS-123|DPI-1067|ORA-01013/.test(String(error.code || error.message))) throw error;
    const toolNames = ['ASTERION_THERMAL_EVIDENCE', 'ASTERION_KIT_READINESS'];
    const evidence = await withConnection(async db => {
      const results = [];
      for (const tool of toolNames) results.push({ tool, result: await runStructuredTool(db, tool, {}) });
      return results;
    });
    res.json({ runtime: 'evidence', evidence });
  }
}).catch(next));

module.exports = router;
