const test = require('node:test');
const assert = require('node:assert/strict');
const { baseline, replaceDataset, tables, documentChunks } = require('../scripts/load');

test('replacement deletes dependent rows before parents and records the active dataset without committing', async () => {
  const statements = [];
  const db = {
    async execute(statement) {
      statements.push(statement.trim());
      return { rows: statement.includes('WORKSHOP_ORDER_ACCESS') ? [[1]] : [] };
    },
    async executeMany(statement, binds) {
      statements.push(statement.trim());
      assert.ok(binds.length);
    },
    commit() { assert.fail('replacement must leave commit to the transaction owner'); },
  };
  await replaceDataset(db, await baseline(), 'baseline');
  assert.equal(statements[1], 'DELETE FROM workshop_order_access');
  assert.ok(statements.indexOf('DELETE FROM telemetry_sample') < statements.indexOf('DELETE FROM bronze_race_event'));
  assert.ok(statements.indexOf('DELETE FROM kit_order_line') < statements.indexOf('DELETE FROM kit_order'));
  assert.ok(Object.keys(tables).every(table => statements.includes('DELETE FROM ' + table)));
  assert.ok(statements.includes('DELETE FROM bronze_telemetry_stream'));
  assert.ok(statements.indexOf('DELETE FROM engineering_document_chunk') < statements.indexOf('DELETE FROM engineering_document'));
  assert.ok(statements.some(sql => sql.startsWith('INSERT INTO engineering_document_chunk')));
  assert.ok(!statements.some(sql => /DELETE FROM bronze_supplier_cdc|TRUNCATE/.test(sql)));
  assert.match(statements.at(-1), /MERGE INTO asterion_dataset_state/);
});

test('engineering chunks retain section citations and fit the embedding input', () => {
  const chunks = documentChunks('# Report\n\n## Results\n\nBench fixture clearance verified.\n\n' + 'bracket '.repeat(240));
  assert.equal(chunks[0].section, 'Results');
  assert.equal(chunks[0].passage, 'Bench fixture clearance verified.');
  assert.ok(chunks.length > 2);
  assert.ok(chunks.every(chunk => chunk.passage.length <= 850));
});
