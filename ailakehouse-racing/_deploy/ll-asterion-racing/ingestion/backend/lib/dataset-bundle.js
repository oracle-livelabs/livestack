const AdmZip = require('adm-zip');
const { assertZipEntrySizes } = require('./zip-limits');
const { tables, optionalTables, compositeKeys } = require('../../scripts/load');

const columns = Object.fromEntries(Object.entries(tables).map(([table, fields]) => [
  table, fields.split(' ').filter(field => field !== 'location').length,
]));
columns.thermal_notice = 8;
const allowedDocument = /^[A-Za-z0-9_-]{1,40}\.md$/;

function makeArchive(bundle) {
  const archive = new AdmZip();
  archive.addFile('racing.json', Buffer.from(JSON.stringify(bundle.manifest, null, 2) + '\n'));
  archive.addFile('telemetry.jsonl', Buffer.from(bundle.telemetry));
  for (const [file, content] of bundle.documents) archive.addFile('engineering/' + file, Buffer.from(content));
  return archive.toBuffer();
}

function readArchive(buffer) {
  const archive = new AdmZip(buffer);
  const entries = archive.getEntries();
  if (entries.length > 100) throw new Error('The dataset contains too many files.');
  assertZipEntrySizes(entries, { maxEntryBytes: 1024 * 1024, maxTotalBytes: 4 * 1024 * 1024 });
  const files = new Map();
  for (const entry of entries) {
    if (entry.isDirectory && entry.entryName === 'engineering/') continue;
    const name = entry.entryName;
    const parts = name.split('/');
    const isDocument = parts.length === 2 && parts[0] === 'engineering' && allowedDocument.test(parts[1]);
    if (entry.isDirectory || files.has(name) || (!['racing.json', 'telemetry.jsonl'].includes(name) && !isDocument)) {
      throw new Error('Unexpected or duplicate dataset entry.');
    }
    const data = entry.getData();
    if (data.length !== entry.header.size) throw new Error('An archive entry does not match its declared size.');
    files.set(name, data.toString('utf8'));
  }
  if (!files.has('racing.json') || !files.has('telemetry.jsonl')) throw new Error('The manifest and telemetry file are required.');
  const manifest = JSON.parse(files.get('racing.json'));
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)
    || Object.keys(manifest).some(name => !Object.hasOwn(columns, name))) {
    throw new Error('The racing manifest contains an unknown dataset.');
  }
  for (const [name, width] of Object.entries(columns)) {
    if (optionalTables.has(name) && !Object.hasOwn(manifest, name)) continue;
    const records = manifest[name];
    if (!Array.isArray(records) || records.length > 3000) throw new Error('Missing or oversized dataset entity: ' + name);
    const keys = new Set();
    for (const record of records) {
      if (!Array.isArray(record) || record.length !== width || typeof record[0] !== 'string'
        || !record.every(value => value === null || typeof value === 'string' || Number.isFinite(value))) {
        throw new Error('Invalid record in ' + name);
      }
      const key = compositeKeys[name] ? JSON.stringify(record.slice(0, 2)) : record[0];
      if (keys.has(key)) throw new Error('Duplicate key in ' + name);
      keys.add(key);
    }
  }
  const documents = new Map();
  for (const [, , file] of manifest.engineering_document) {
    const body = files.get('engineering/' + file);
    if (typeof file !== 'string' || !allowedDocument.test(file) || !body?.trim() || Buffer.byteLength(body) > 4000) {
      throw new Error('Missing engineering document referenced by the manifest.');
    }
    documents.set(file, body);
  }
  for (const design of manifest.cooling_design) {
    if (!/^\/designs\/[a-c]\.png$/.test(design[5])) throw new Error('Use a drawing included in the workshop image bundle.');
  }
  const drawings = new Set(['a', 'b', 'c', 'a-section', 'a-mount', 'b-r1', 'b-r2', 'b-side', 'b-bracket', 'c-section', 'c-side', 'c-core']
    .map(name => '/designs/' + name + '.png'));
  for (const row of manifest.cooling_drawing || []) {
    if (!drawings.has(row[4])) throw new Error('Use an indexed drawing included in the workshop image bundle.');
  }
  const races = new Set(manifest.race_session.map(row => row[0]));
  const timeline = new Set();
  const telemetry = files.get('telemetry.jsonl');
  const eventIds = new Set();
  for (const line of telemetry.trim().split('\n').filter(Boolean)) {
    const event = JSON.parse(line);
    const identity = JSON.stringify([event?.raceId, event?.carId, event?.elapsedMin]);
    if (!event || !races.has(event.raceId) || timeline.has(identity) || typeof event.eventId !== 'string' || typeof event.raceId !== 'string'
      || typeof event.carId !== 'string' || eventIds.has(event.eventId)
      || ![event.elapsedMin, event.coolantC, event.requestedPowerPct, event.deliveredPowerPct].every(Number.isFinite)
      || event.elapsedMin < 0 || [event.requestedPowerPct, event.deliveredPowerPct].some(power => power < 0 || power > 100)) {
      throw new Error('The telemetry file contains an invalid or duplicate event.');
    }
    eventIds.add(event.eventId);
    timeline.add(identity);
  }
  return { manifest, documents, telemetry, counts: { ...Object.fromEntries(Object.keys(columns).map(key => [key, manifest[key]?.length || 0])), telemetry: eventIds.size } };
}

module.exports = { makeArchive, readArchive };
