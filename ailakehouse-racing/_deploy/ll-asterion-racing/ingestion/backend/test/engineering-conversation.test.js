const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../config/database');
const selectAI = require('../lib/selectAiService');

test('sourcing follow-ups reuse the registered Oracle conversation within the same learner session', async t => {
  let created = 0;
  const calls = [];
  t.mock.method(selectAI, 'fetchRuntimeStatus', async () => ({ available: true, runtime: 'select_ai' }));
  t.mock.method(db, 'getConnection', async () => ({
    async close() {},
    async execute(sql, binds) {
      if (sql.includes('FROM all_objects')) return { rows: [{ OBJECT_NAME: 'DBMS_CLOUD_AI_AGENT' }] };
      if (sql.includes('FROM user_cloud_ai_profiles')) return { rows: [{
        PROFILE_STATUS: 'ENABLED', PROFILE_MODEL: 'xai.grok-4.3', ENABLED_TOOL_COUNT: 2,
        VALID_FUNCTION_COUNT: 2, ENABLED_AGENT_COUNT: 2, ENABLED_TASK_COUNT: 2,
        ENABLED_TEAM_COUNT: 1, ENGINEERING_COUNT: 5,
      }] };
      if (sql.includes('CREATE_CONVERSATION')) return { rows: [{ CONVERSATION_ID: 'oracle-' + ++created }] };
      if (sql.includes('RUN_TEAM')) {
        calls.push([JSON.parse(binds.params).conversation_id, binds.prompt]);
        return { outBinds: { response: 'Test response' } };
      }
      if (sql.includes('user_ai_agent_tool_history')) return { rows: [] };
      throw Error('Unexpected database operation in test');
    },
  }));
  t.mock.method(db, 'execute', async () => ({ outBinds: { actionId: [calls.length] } }));
  const router = require('../routes/agents');
  const handler = router.stack.find(layer => layer.route?.path === '/chat').route.stack[0].handle;
  async function ask(question, conversation, user = 'learner1') {
    const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { this.data = data; } };
    await handler({ demoUser: user, body: { team: 'ENGINEERING_SOURCING_TEAM', question, conversation } }, res);
    return res;
  }

  const brief = 'Prepare a sourcing brief for Design B.';
  const follow = 'Which test plan covers those inspections?';
  const change = 'Now check Design C.';
  const first = await ask(brief);
  assert.ok(first.data.conversation);
  assert.equal(first.data.conversationId, undefined);
  assert.equal((await ask(follow, first.data.conversation)).data.conversation, first.data.conversation);
  assert.equal((await ask(change, first.data.conversation)).statusCode, 200);
  assert.equal((await ask(follow, first.data.conversation, 'learner2')).statusCode, 409);
  assert.equal((await ask(brief)).data.actionId, 4);
  assert.deepEqual(calls, [['oracle-1', brief], ['oracle-1', follow], ['oracle-1', change], ['oracle-2', brief]]);
});
