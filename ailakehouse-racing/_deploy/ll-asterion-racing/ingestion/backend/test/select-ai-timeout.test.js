const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../config/database');
const selectAiObjects = require('../../db/schema/select_ai_objects.json');

const callTimeoutMs = 2500;
const question = 'Show me our products';
const generatedSql = 'SELECT product_id FROM products';

function mockSelectAi(t, respond, cancel = () => {}) {
  const config = {
    APP_AI_PROFILE_AUTO_SETUP: 'true',
    APP_AI_PROFILE_NAME: 'PG_GENAI_PROFILE',
    APP_AI_CREDENTIAL_NAME: 'PG_OCI_GENAI_CRED',
    ORACLE_USER: 'PG',
    OCI_GENAI_MODEL: 'cohere.command-a-03-2025',
    OCI_GENAI_EMBEDDING_MODEL: 'cohere.embed-v4.0',
    SELECT_AI_FALLBACK_MODELS: '',
    OCI_REGION: 'us-chicago-1',
    OCI_COMPARTMENT_ID: 'compartment',
    OCI_USER_OCID: 'user',
    OCI_TENANCY_OCID: 'tenancy',
    OCI_FINGERPRINT: 'fingerprint',
    OCI_PRIVATE_KEY: 'private-key',
    SELECT_AI_CALL_TIMEOUT_MS: String(callTimeoutMs),
  };
  const configBefore = Object.fromEntries(Object.keys(config).map(key => [key, process.env[key]]));
  Object.assign(process.env, config);

  const profileAttributes = {
    model: config.OCI_GENAI_MODEL,
    embedding_model: config.OCI_GENAI_EMBEDDING_MODEL,
    region: config.OCI_REGION,
    object_list: JSON.stringify(selectAiObjects.map(name => ({ owner: config.ORACLE_USER, name }))),
  };
  const modelCalls = [];
  const ddl = [];
  const connections = [];
  t.mock.method(db, 'getConnection', async () => {
    const connection = {
      callTimeout: 0,
      closed: false,
      async execute(sql, binds) {
        if (sql.includes('FROM all_objects')) {
          return { rows: ['DBMS_CLOUD', 'DBMS_CLOUD_AI'].map(name => ({ OBJECT_NAME: name })) };
        }
        if (sql.includes('FROM user_cloud_ai_profiles')) {
          return { rows: [{ PROFILE_NAME: config.APP_AI_PROFILE_NAME, STATUS: 'ENABLED' }] };
        }
        if (sql.includes('FROM user_cloud_ai_profile_attributes')) {
          return { rows: Object.entries(profileAttributes).map(([name, value]) => ({
            ATTRIBUTE_NAME: name,
            ATTRIBUTE_VALUE: value,
          })) };
        }
        if (/DBMS_CLOUD(?:_AI)?\.(?:CREATE|DROP)_/.test(sql)) {
          ddl.push(sql);
          return {};
        }
        if (sql.includes('DBMS_CLOUD_AI.GENERATE')) {
          modelCalls.push({ action: binds.action, prompt: binds.prompt, callTimeout: this.callTimeout });
          return { rows: [{ RESPONSE: await respond(binds.action) }] };
        }
        if (sql === generatedSql) return { rows: [{ PRODUCT_ID: 1 }], metaData: [{ name: 'PRODUCT_ID' }] };
        throw new Error(`Unexpected SQL: ${sql}`);
      },
      async break() {
        cancel();
      },
      async close() {
        this.closed = true;
      },
    };
    connections.push(connection);
    return connection;
  });

  const modulePath = require.resolve('../lib/selectAiService');
  delete require.cache[modulePath];
  t.after(() => {
    delete require.cache[modulePath];
    for (const [key, value] of Object.entries(configBefore)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  return { service: require(modulePath), modelCalls, ddl, connections };
}

test('profile discovery returns metadata without invoking the model', async t => {
  const { service, modelCalls, ddl, connections } = mockSelectAi(t, () => {
    throw new Error('Model unavailable');
  });

  const result = await service.getAvailableProfiles();
  assert.equal(result.activeProfile, 'PG_GENAI_PROFILE');
  assert.equal(result.profiles.length, 1);
  assert.equal(result.runtime.verified, false);
  assert.deepEqual(modelCalls, []);
  assert.deepEqual(ddl, []);
  assert.equal(connections.length, 1);
  assert.equal(connections[0].closed, true);
});

test('a cold narrate request runs only the native narrate action within the driver call bound', async t => {
  const answer = 'We have products in the catalog.';
  const { service, modelCalls, ddl, connections } = mockSelectAi(t, action => (
    action === 'showsql' ? generatedSql : answer
  ));

  const result = await service.runSelectAiQuestion(question);
  assert.equal(result.sql, null);
  assert.equal(result.answer, answer);
  assert.deepEqual(modelCalls.map(call => call.action), ['narrate']);
  assert.ok(modelCalls.every(call => call.prompt.includes(question) && call.prompt.includes('Asterion Racing')));
  assert.equal(result.model, 'cohere.command-a-03-2025');
  assert.deepEqual(Object.keys(result.timings), ['narration']);
  assert.ok(modelCalls.every(call => call.callTimeout > 0 && call.callTimeout <= callTimeoutMs));
  assert.deepEqual(ddl, []);
  assert.ok(connections.every(connection => connection.closed));
});

for (const code of ['NJS-123', 'DPI-1067']) {
  test(`a ${code} during showsql becomes a gateway timeout and releases the connection`, async t => {
    const { service, modelCalls, ddl, connections } = mockSelectAi(t, () => {
      throw Object.assign(new Error('database call timed out'), { code });
    });

    await assert.rejects(service.runSelectAiQuestion(question, { mode: 'showsql' }), { statusCode: 504 });
    assert.deepEqual(modelCalls.map(call => call.action), ['showsql']);
    assert.deepEqual(ddl, []);
    assert.ok(connections.every(connection => connection.closed));
  });
}

test('a native narration timeout preserves the phase and releases the connection', async t => {
  const { service, modelCalls, connections } = mockSelectAi(t, () => {
    throw Object.assign(new Error('database call timed out'), { code: 'NJS-123' });
  });
  await assert.rejects(service.runSelectAiQuestion(question), { statusCode: 504, phase: 'narration' });
  assert.deepEqual(modelCalls.map(call => call.action), ['narrate']);
  assert.ok(connections.every(connection => connection.closed));
});

test('an explicit failed inference probe does not recreate a valid profile or credential', async t => {
  const { service, modelCalls, ddl } = mockSelectAi(t, () => 'UNAVAILABLE');

  const result = await service.fetchRuntimeStatus({ force: true, verify: true });
  assert.equal(result.available, false);
  assert.equal(modelCalls.length, 1);
  assert.equal(modelCalls[0].action, 'chat');
  assert.deepEqual(ddl, []);
  assert.equal((await service.getAvailableProfiles()).activeProfile, 'PG_GENAI_PROFILE');
});

test('aborting the request interrupts active SQL generation and returns the connection', async t => {
  const started = Promise.withResolvers();
  const execution = Promise.withResolvers();
  const { service, modelCalls, connections } = mockSelectAi(t, () => {
    started.resolve();
    return execution.promise;
  }, () => execution.reject(new Error('Oracle query cancelled')));

  const controller = new AbortController();
  const request = service.runSelectAiQuestion(question, { mode: 'showsql', signal: controller.signal });
  await started.promise;
  controller.abort();
  await assert.rejects(request, /Oracle query cancelled/);
  assert.deepEqual(modelCalls.map(call => call.action), ['showsql']);
  assert.ok(connections.every(connection => connection.closed && connection.callTimeout === 0));
});

test('Show SQL rejects a commented response without executing it', async t => {
  const { service, modelCalls } = mockSelectAi(t, () => 'SELECT design /* simulation */ FROM aiel_sims');
  await assert.rejects(service.runSelectAiQuestion('Compare simulations', { mode: 'showsql' }),
    /Comments and multiple statements are not allowed/);
  assert.deepEqual(modelCalls.map(call => call.action), ['showsql']);
});

test('Run SQL returns validated query rows and Chat uses the engineering context', async t => {
  const { service, modelCalls } = mockSelectAi(t, action => action === 'showsql' ? generatedSql : 'Engineering components');
  const result = await service.runSelectAiQuestion(question, { mode: 'runsql' });
  assert.deepEqual(result.rows, [{ PRODUCT_ID: 1 }]);
  const chat = await service.runSelectAiQuestion(question, { mode: 'chat' });
  assert.equal(chat.answer, 'Engineering components');
  assert.deepEqual(modelCalls.map(call => call.action), ['showsql', 'chat']);
  assert.ok(modelCalls.every(call => call.prompt.includes(question) && call.prompt.includes('Asterion Racing')));
});

test('running the reviewed Show SQL query uses its exact SQL without another model call', async t => {
  const { service, modelCalls } = mockSelectAi(t, action => action === 'showsql' ? generatedSql : 'Narrated answer');
  const shown = await service.runSelectAiQuestion(question, { mode: 'showsql' });
  const reviewed = { sql: shown.sql, profile: shown.profile };
  const result = await service.runSelectAiQuestion(question, { mode: 'runsql', reviewed });
  assert.equal(result.sql, shown.sql);
  assert.deepEqual(result.rows, [{ PRODUCT_ID: 1 }]);
  await assert.rejects(service.runSelectAiQuestion(question, {
    mode: 'runsql', reviewed: { ...reviewed, profile: 'OLD_PROFILE' },
  }), /active profile has changed/);
  await assert.rejects(service.runSelectAiQuestion(question, {
    mode: 'runsql', reviewed: { ...reviewed, sql: 'SELECT design /* comment */ FROM aiel_sims' },
  }), /Comments and multiple statements are not allowed/);
  assert.deepEqual(modelCalls.map(call => call.action), ['showsql']);
});
