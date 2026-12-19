import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { Kafka } from 'kafkajs';

const topic = process.env.KAFKA_TOPIC || 'peakgear.demand.signals.raw';
const port = Number(process.env.PORT || 18088);
const cadence = Math.max(100, Number(process.env.SIGNAL_RATE_MS) || 1500);
const brokers = (process.env.KAFKA_BROKERS || 'localhost:19092').split(',');
const samples = (await readFile(process.env.TELEMETRY_PATH || '../demodata/bronze/telemetry.jsonl', 'utf8'))
  .trim().split('\n').map(line => JSON.parse(line));
const campaigns = {
  race: samples.filter(sample => sample.raceId === 'PREV'),
  mixed: ['R-229', 'T-184', 'T-198', 'T-203'].flatMap(race => samples.filter(sample => sample.raceId === race)),
  transitions: samples.filter(sample => ['PREV', 'T-203'].includes(sample.raceId)
    && (sample.coolantC > 108 || (sample.elapsedMin >= 28 && sample.elapsedMin <= 34))),
};
let scenario = 'race';
const kafka = new Kafka({ clientId: 'asterion-telemetry-replay', brokers });
const producer = kafka.producer({ allowAutoTopicCreation: false });
let connection;
let active = false;
let timer;
let cursor = 0;
let published = 0;
let lastEventId = null;

async function connect() {
  const admin = kafka.admin();
  await admin.connect();
  try {
    await admin.createTopics({ topics: [{ topic, numPartitions: Number(process.env.KAFKA_TOPIC_PARTITIONS || 3) }] });
  } finally {
    await admin.disconnect();
  }
  await producer.connect();
}

let pending = Promise.resolve();
function produce() {
  const operation = pending.then(sendSample);
  pending = operation.catch(() => {});
  return operation;
}

async function sendSample() {
  connection ||= connect().catch(error => { connection = undefined; throw error; });
  await connection;
  const campaign = campaigns[scenario];
  const sample = campaign[cursor++ % campaign.length];
  const event_id = 'LIVE-' + randomUUID();
  const observed_at = new Date().toISOString();
  const payload = JSON.stringify({ ...sample, eventId: event_id, replayedFrom: sample.eventId,
    emittedAt: observed_at, scenario });
  await producer.send({ topic, acks: -1, messages: [{ key: sample.carId, value: JSON.stringify({ event_id, payload, observed_at }) }] });
  published++;
  lastEventId = event_id;
}

async function loop() {
  if (!active) return;
  try {
    await produce();
  } catch (error) {
    console.error('Kafka publish failed:', error.message);
  } finally {
    if (active) timer = setTimeout(loop, cadence);
  }
}

function status() {
  return { active, topic, published, lastEventId, cadence, scenario };
}

const server = http.createServer(async (req, res) => {
  const output = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && url.pathname === '/reset') {
      active = false;
      clearTimeout(timer);
      await pending;
      scenario = 'race';
      cursor = published = 0;
      lastEventId = null;
      return output(200, status());
    }
    const mode = url.searchParams.get('scenario');
    if (mode && (!Object.hasOwn(campaigns, mode) || !campaigns[mode].length || active)) {
      return output(400, { error: 'Choose a populated replay scenario while stopped.' });
    }
    if (mode && mode !== scenario) {
      scenario = mode;
      cursor = 0;
    }
    if (req.method === 'GET' && ['/health', '/status'].includes(req.url)) return output(200, status());
    if (req.method === 'POST' && url.pathname === '/topic') {
      connection ||= connect().catch(error => { connection = undefined; throw error; });
      await connection;
      return output(200, { ok: true, topic });
    }
    if (req.method === 'POST' && url.pathname === '/produce-once') {
      await produce();
      return output(200, status());
    }
    if (req.method === 'POST' && url.pathname === '/start') {
      if (!active) {
        connection ||= connect().catch(error => { connection = undefined; throw error; });
        await connection;
        if (!active) {
          active = true;
          timer = setTimeout(loop, 0);
        }
      }
      return output(200, status());
    }
    if (req.method === 'POST' && url.pathname === '/stop') {
      active = false;
      clearTimeout(timer);
      return output(200, status());
    }
    return output(404, { error: 'Unknown replay operation.' });
  } catch (error) {
    console.error('Kafka replay failed:', error.message);
    return output(503, { error: 'Kafka is unavailable.' });
  }
});

server.listen(port, '0.0.0.0');
process.once('SIGTERM', () => {
  active = false;
  clearTimeout(timer);
  server.close(() => producer.disconnect().catch(console.error));
});
