const assert = require('node:assert/strict');
const test = require('node:test');
const AdmZip = require('adm-zip');
const { baseline } = require('../scripts/load');
const { makeArchive, readArchive } = require('../backend/lib/dataset-bundle');

test('baseline ZIP retains measurements, relationships, and engineering documents', async () => {
  const input = await baseline();
  const result = readArchive(makeArchive(input));
  assert.equal(result.counts.telemetry, 904);
  assert.equal(result.counts.engineering_document, 23);
  for (const id of ['ENG-RPT-01', 'SPEC-B', 'TP-B-01']) {
    assert.ok(result.documents.has(id + '.md'));
  }
  assert.equal(result.counts.cooling_drawing, 12);
  assert.equal(input.telemetry.split('\n').filter(line => line && JSON.parse(line).raceId === 'PREV').length, 162);
  assert.equal(result.counts.cooling_design, 3);
  assert.deepEqual(result.manifest, input.manifest);
  assert.deepEqual(result.documents, input.documents);
});

test('dataset import rejects unknown entries, invalid drawings, and duplicate telemetry', async () => {
  const input = await baseline();
  const archive = new AdmZip(makeArchive(input));
  archive.addFile('unexpected.json', Buffer.from('{}'));
  assert.throws(() => readArchive(archive.toBuffer()), /Unexpected/);
  input.manifest.cooling_design[0][5] = 'https://other.example/drawing.png';
  assert.throws(() => readArchive(makeArchive(input)), /drawing/);
  input.manifest.cooling_design[0][5] = '/designs/a.png';
  input.telemetry += input.telemetry.split('\n')[0] + '\n';
  assert.throws(() => readArchive(makeArchive(input)), /duplicate event/);
});

test('historical evidence joins to source records and the canonical sourcing outcome is unchanged', async () => {
  const fs = require('node:fs/promises');
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  const asset = relative => fs.readFile(path.join(root, relative), 'utf8');
  const { manifest: m, telemetry } = await baseline();
  const keys = name => new Set(m[name].map(row => row[0]));
  const events = telemetry.trim().split('\n').map(JSON.parse);
  const observations = new Map(events.map(event => [event.eventId, event]));
  const sessions = new Map(m.test_session.map(row => [row[0], row]));
  for (const event of events) {
    assert.ok(sessions.has(event.raceId + '-' + event.carId));
  }
  for (const [, race, key, doc] of m.thermal_notice) {
    assert.ok(keys('engineering_document').has(doc));
    if (key) assert.equal(observations.get(key).raceId, race);
  }
  for (const [requirement, document] of m.requirement_source) {
    assert.ok(keys('design_requirement').has(requirement));
    assert.ok(keys('engineering_document').has(document));
  }
  const historical = await asset('source-databases/postgres/01-racing.sql');
  for (const row of m.test_session) assert.ok(historical.includes("'" + row.join("', '") + "'"));
  const stock = await asset('source-databases/mysql/01-racing.sql');
  assert.match(stock, /'ST-BRK-E', 'BRK-B', 'B', 'EAST', 'HIST-201', 5, 4/);
  const mongo = await asset('source-databases/mongodb/01-racing.js');
  const inspections = JSON.parse(mongo.split('insertMany(')[1].split(');')[0]);
  const kits = new Map(m.cooling_kit.map(row => [row[0], row[1]]));
  const programs = new Map(m.cooling_program.map(row => [row[0], row[1]]));
  const orders = new Map(m.kit_order.map(row => [row[1], row[0]]));
  for (const row of inspections) {
    assert.equal(kits.get(row.kit_id), row.program_id);
    assert.equal(programs.get(row.program_id), row.design_id);
    assert.equal(orders.get(row.program_id), row.order_id);
    assert.ok(keys('design_requirement').has(row.requirement_id));
    assert.ok(keys('kit_inspection').has(row.inspection_id));
  }
  for (const row of m.cooling_drawing) {
    await fs.access(path.join(root, 'frontend/public', row[4]));
    assert.ok(keys('cooling_design').has(row[1]));
    assert.doesNotMatch(row[4], /query-/);
  }
  const canonical = events.filter(event => event.raceId === 'PREV');
  assert.equal(canonical.filter(event => event.coolantC > 108).length, 76);
  assert.equal(canonical.filter(event => event.deliveredPowerPct < event.requestedPowerPct).length, 48);
  const current = m.cooling_program.find(row => row[0] === 'COOL-1');
  assert.deepEqual(current.slice(1), ['B', 'EC-204', 'Approved for sourcing', 4, 120, 30000]);
  assert.deepEqual(m.supplier_scenario.find(row => row[0] === 'LUMEN').slice(2), ['Lumen', 26000, 114, 1, 1]);
  assert.equal(m.kit_order_line.filter(row => row[1] === 'KIT-PO-204').reduce((total, row) => total + row[3] * row[4], 0), 26000);
  assert.equal(m.cooling_kit.filter(row => row[1] === 'COOL-1' && row.slice(2).every(status => status === 'Pending')).length, 4);
  const baseCsv = await asset('demodata/bronze/cooling_design_raw.csv');
  const changes = await asset('demodata/bronze/cooling_design_changes.csv');
  const designIds = csv => csv.trim().split('\n').slice(1).map(line => line.split(',')[0]);
  assert.deepEqual(designIds(baseCsv), ['A', 'B', 'C']);
  assert.deepEqual(designIds(changes), ['B', 'B-R2']);
  assert.equal(new Set([...designIds(baseCsv), ...designIds(changes)]).size, 4);
});
