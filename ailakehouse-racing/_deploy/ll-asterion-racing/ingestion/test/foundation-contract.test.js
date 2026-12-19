const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

test('Foundation SQL and prepared mapping preserve the learner contract', () => {
  const result = spawnSync('python3', ['-B', path.join(__dirname, 'foundation_contract.py')], {
    encoding: 'utf8',
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
