const assert = require('node:assert/strict');
const test = require('node:test');
const { personaMiddleware, currentPersona, asOperator } = require('../backend/lib/session-persona');

test('workshop persona is confined to the request and cannot select the operator identity', async () => {
  const read = name => personaMiddleware({ get: () => name }, {}, async () => {
    await Promise.resolve();
    return currentPersona();
  });
  assert.deepEqual(await Promise.all([read('engineering'), read('sourcing'), read('ASTERION_OPERATOR')]),
    ['ASTERION_ENGINEERING', 'ASTERION_SOURCING', 'ASTERION_OBSERVER']);
  assert.equal(currentPersona(), undefined);
  assert.equal(await asOperator(async () => currentPersona()), 'ASTERION_OPERATOR');
  assert.equal(currentPersona(), undefined);
});
