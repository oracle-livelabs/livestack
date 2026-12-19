const assert = require('node:assert/strict');
const test = require('node:test');
const { validateGeneratedSql } = require('../backend/lib/select-ai-query');

test('accepts and normalizes formatted racing SELECT and WITH output', () => {
  assert.deepEqual(validateGeneratedSql('```sql\nSELECT * FROM PG.GOLD_TELEMETRY;\n```'), {
    ok: true, sql: 'SELECT * FROM PG.GOLD_TELEMETRY',
  });
  assert.equal(validateGeneratedSql('WITH samples AS (SELECT * FROM gold_telemetry) SELECT * FROM samples').ok, true);
});

test('rejects writes, extra statements, metadata access, and other schemas', () => {
  for (const sql of [
    'UPDATE cooling_kit SET delivery_status = 1',
    'SELECT 1 FROM dual; SELECT 2 FROM dual',
    'SELECT * FROM external_schema.gold_telemetry',
    'SELECT * FROM user_tables',
    'SELECT * FROM gold_telemetry@partner',
    'SELECT /* hint */ * FROM gold_telemetry',
  ]) assert.equal(validateGeneratedSql(sql).ok, false, sql);
});
