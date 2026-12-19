const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { withConnection, query } = require('../config/db');

const DEFAULT_OSA_HTTPS_PORT = '8085';
const DEFAULT_OSA_ADMIN_USER = 'osaadmin';
const DEFAULT_OSA_SPARK_STATUS_URL = 'http://ggsa:28080/json/';
const DEFAULT_SIGNAL_GENERATOR_URL = 'http://ggsa:18088';
const DEFAULT_KAFKA_CONNECTION_NAME = 'PeakGear_Kafka';
const DEFAULT_ADB_CONNECTION_NAME = 'PeakGear_ADB';
const DEFAULT_SOURCE_NAME = 'PeakGear_Demand_Signal_Stream';
const DEFAULT_TARGET_NAME = 'PeakGear_Bronze_Demand_Signals';
const DEFAULT_PIPELINE_NAME = 'PeakGear_Realtime_Demand_Pipeline';
const DEFAULT_TOPIC = 'peakgear.demand.signals.raw';
const DEFAULT_BOOTSTRAP = 'localhost:19092';
const FIXED_SOURCE_ID = '48a769e3-5efa-5f22-99ed-dcb1da4978fe';
const FIXED_TARGET_ID = '28ab8a40-52f4-5508-8700-ca5c66ba6370';
const FIXED_APPLICATION_ID = '7fca5b13-d308-5f5c-b8d8-25c029432d1a';
const TARGET_BINDING_ALIAS = 'ASTERION_TELEMETRY_STREAM';
const TARGET_TABLE_NAME = 'BRONZE_TELEMETRY_STREAM';
const refreshedTargetIds = new Set();

const STREAM_FIELDS = [
  ['event_id', 'text'],
  ['payload', 'text'],
  ['observed_at', 'datetime_with_format'],
];

const TARGET_FIELDS = [
  ['EVENT_ID', 'text', false],
  ['PAYLOAD', 'text', false],
];

const TARGET_MAPPING = {
  EVENT_ID: 'event_id',
  PAYLOAD: 'payload',
};

const PIPELINE_PROPERTIES = {
  'kafka.intermediate.topic.retention.period': '3600000',
  'kafka.topic.offset': 'latest',
  'spark.driver.cores': '1',
  'spark.driver.memory': '768',
  'spark.executor.cores': '1',
  'spark.executor.instances': '1',
  'spark.executor.memory': '768',
  // Spark executors run the JDBC target sink. Keep the wallet URL compatibility
  // agent on that JVM as well as the OSA and Spark-driver JVMs.
  'spark.executor.extraJavaOptions': '--add-exports=java.base/jdk.internal.org.objectweb.asm=ALL-UNNAMED -javaagent:/u01/osa/osa-base/compat/jdbc-wallet-compat-agent.jar',
  'draft.spark.driver.cores': '1',
  'draft.spark.driver.memory': '768m',
  'draft.spark.executor.cores': '1',
  'draft.spark.executor.instances': '1',
  'draft.spark.executor.memory': '768m',
  'spark.executor.startup.timeout': '120s',
  'spark.k8s.driver.cores': '1000',
  'spark.k8s.driver.memory': '800',
  'spark.k8s.executor.cores': '1000',
  'spark.k8s.executor.memory': '500',
  'spark.log.level': 'ERROR',
  'spark.streaming.batch.duration': '1000',
  'osa.hotdeploy.status.retryMax': '30',
  'osa.hotdeploy.status.retryInterval': '15000',
  'osa.spark.deploy.timeout': '180000',
  'osa.spark.deploy.pingPeriod': '2000',
  'osa.spark.undeploy.timeout': '120000',
  'osa.spark.ha.enabled': false,
  'kafka.intermediate.topic.enabled': true,
  'datastream.offset': true,
  'datastream.reset.offset': 'now',
  'datastream.lcrvalue': '',
  'datastream.timestamp': '',
};

// OSA's internal applications API stores the editable draft. Publishing from
// the Catalog uses the public v1 pipeline API and requires this complete
// deployment configuration; PATCH applications/{id} with published:true only
// leaves the application in Draft mode.
const PIPELINE_PUBLISH_CONFIG = {
  batchDuration: 1000,
  driverCores: 1,
  driverMemory: 800,
  enableCheckPointing: false,
  enableIntermediateTopic: true,
  exectorCores: 2,
  executorInstance: 1,
  executorMemory: 800,
  intermediateTopicRetentionPeriod: 3600000,
  logLevel: 'Error',
  resetOffset: false,
  topicOffset: 'latest',
};

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cleanText(value) {
  return String(value || '').trim();
}

function defaultOsaApiBaseUrl() {
  const port = cleanText(process.env.GGSA_OSA_HTTPS_PORT) || DEFAULT_OSA_HTTPS_PORT;
  return `https://ggsa:${port}/osa/services/v0.1`;
}

function enabled(value, defaultValue = true) {
  const text = cleanText(value).toLowerCase();
  if (!text) return defaultValue;
  return ['1', 'true', 'yes', 'on'].includes(text);
}

function normalizeBaseUrl(value) {
  return cleanText(value || defaultOsaApiBaseUrl()).replace(/\/+$/, '');
}

function responseCookies(headers) {
  const setCookie = headers['set-cookie'];
  const values = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return values.map((value) => String(value).split(';')[0]).filter(Boolean).join('; ');
}

function rawRequest(url, { method = 'GET', headers = {}, body = null, timeoutMs = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const transport = parsed.protocol === 'https:' ? https : http;
    const agent = parsed.protocol === 'https:'
      ? new https.Agent({ rejectUnauthorized: parsed.hostname !== 'ggsa' })
      : undefined;
    const requestHeaders = { ...headers };

    if (body && !requestHeaders['Content-Length']) {
      requestHeaders['Content-Length'] = Buffer.byteLength(body);
    }

    const req = transport.request(parsed, {
      method,
      headers: requestHeaders,
      agent,
      timeout: timeoutMs,
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        const responseBody = Buffer.concat(chunks).toString('utf8');
        if ((res.statusCode || 0) < 200 || (res.statusCode || 0) >= 300) {
          const err = new Error(`OSA API ${method} ${parsed.pathname} returned HTTP ${res.statusCode}`);
          err.statusCode = res.statusCode;
          err.body = responseBody;
          reject(err);
          return;
        }
        resolve({ statusCode: res.statusCode || 0, headers: res.headers, body: responseBody });
      });
    });

    req.on('timeout', () => req.destroy(new Error(`OSA API request timed out after ${timeoutMs}ms`)));
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function parseJson(body) {
  if (!body) return {};
  return JSON.parse(body);
}

function unwrapOsaData(response) {
  if (response && Object.prototype.hasOwnProperty.call(response, 'data')) {
    return response.data?.data || response.data;
  }
  return response;
}

function assertOsaSuccess(response, action) {
  if (response?.success === false) {
    throw new Error(`${action} failed: ${response.message || response.errorCode || 'OSA returned success=false'}`);
  }
  return response;
}

class OsaApi {
  constructor(config) {
    this.baseUrl = normalizeBaseUrl(config.apiBaseUrl);
    this.pipelineBaseUrl = this.baseUrl.replace(/\/v(?:0\.1|1(?:\.0)?)$/, '/v1');
    this.username = config.adminUser;
    this.password = config.adminPassword;
    this.timeoutMs = config.timeoutMs;
    this.cookie = '';
  }

  async login() {
    const body = JSON.stringify({ username: this.username, password: this.password });
    const response = await rawRequest(`${this.baseUrl}/auth/token`, {
      method: 'POST',
      timeoutMs: this.timeoutMs,
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    this.cookie = responseCookies(response.headers);
  }

  async requestAt(baseUrl, path, { method = 'GET', body = null, optional = false } = {}) {
    const payload = body == null ? null : JSON.stringify(body);
    try {
      const response = await rawRequest(`${baseUrl}/${path.replace(/^\/+/, '')}`, {
        method,
        timeoutMs: this.timeoutMs,
        headers: {
          ...(this.cookie ? { Cookie: this.cookie } : {}),
          ...(payload ? { 'Content-Type': 'application/json' } : {}),
        },
        body: payload,
      });
      return parseJson(response.body);
    } catch (err) {
      if (optional && (err.statusCode === 404 || err.statusCode === 500)) return null;
      throw err;
    }
  }

  request(path, options) {
    return this.requestAt(this.baseUrl, path, options);
  }

  pipelineRequest(path, options) {
    return this.requestAt(this.pipelineBaseUrl, path, options);
  }

  get(path, options) {
    return this.request(path, { ...options, method: 'GET' });
  }

  post(path, body) {
    return this.request(path, { method: 'POST', body });
  }

  put(path, body) {
    return this.request(path, { method: 'PUT', body });
  }

  patch(path, body) {
    return this.request(path, { method: 'PATCH', body });
  }

  delete(path) {
    return this.request(path, { method: 'DELETE' });
  }

  publishPipeline(id) {
    return this.pipelineRequest(`pipelines/${id}/publish`, {
      method: 'PATCH',
      body: PIPELINE_PUBLISH_CONFIG,
    });
  }

  getPublishedPipelines() {
    return this.pipelineRequest('pipelines?state=published', { optional: true });
  }
}

function getSetupConfig() {
  return {
    enabled: enabled(process.env.OSA_AUTO_STREAMING_PIPELINE, false),
    signalGeneratorUrl: normalizeBaseUrl(process.env.SIGNAL_GENERATOR_URL || DEFAULT_SIGNAL_GENERATOR_URL),
    osa: {
      apiBaseUrl: normalizeBaseUrl(process.env.OSA_API_BASE_URL),
      adminUser: cleanText(process.env.OSA_ADMIN_USER) || DEFAULT_OSA_ADMIN_USER,
      adminPassword: process.env.OSA_ADMIN_PASSWORD || '',
      timeoutMs: Number(process.env.OSA_SETUP_TIMEOUT_MS || 120000),
      kafkaConnectionName: cleanText(process.env.OSA_KAFKA_CONNECTION_NAME) || DEFAULT_KAFKA_CONNECTION_NAME,
      adbConnectionName: cleanText(process.env.OSA_ADB_CONNECTION_NAME) || DEFAULT_ADB_CONNECTION_NAME,
      sourceName: cleanText(process.env.OSA_STREAMING_SOURCE_NAME) || DEFAULT_SOURCE_NAME,
      targetName: cleanText(process.env.OSA_STREAMING_TARGET_NAME) || DEFAULT_TARGET_NAME,
      pipelineName: cleanText(process.env.OSA_STREAMING_PIPELINE_NAME) || DEFAULT_PIPELINE_NAME,
      topic: cleanText(process.env.SIGNAL_KAFKA_TOPIC) || DEFAULT_TOPIC,
      kafkaBootstrap: cleanText(process.env.OSA_KAFKA_BOOTSTRAP) || DEFAULT_BOOTSTRAP,
      sparkStatusUrl: cleanText(process.env.OSA_SPARK_STATUS_URL) || DEFAULT_OSA_SPARK_STATUS_URL,
    },
  };
}

async function ensureStreamingLakehouseObjects() {
  const columns = await withConnection(connection => query(connection, `
    SELECT column_name FROM user_tab_columns
    WHERE table_name = 'BRONZE_TELEMETRY_STREAM' AND column_name IN ('EVENT_ID','PAYLOAD')
      AND data_type = 'VARCHAR2'
  `));
  if (columns.length !== 2) throw new Error('Initialize the Asterion Bronze telemetry table before configuring Stream Analytics.');
}

function metadata(name, displayName, description) {
  return {
    displayName,
    name,
    description,
    attachedTagNames: [],
  };
}

function topLevelMetadata(payload, name, displayName, description) {
  return {
    ...payload,
    metadata: metadata(name, displayName, description),
    description,
    displayName,
    attachedTagNames: [],
    wname: name,
  };
}

function producedShape() {
  return {
    id: '',
    displayName: 'Asterion Telemetry Event',
    eventTimestampFieldName: 'observed_at',
    fields: STREAM_FIELDS.map(([id, typeId]) => ({
      id,
      typeId,
      path: id,
      properties: {},
      nullable: false,
      primaryKey: false,
      name: id,
    })),
    attachment: '',
  };
}

function consumedShape() {
  return {
    id: '',
    displayName: TARGET_TABLE_NAME,
    fields: TARGET_FIELDS.map(([id, typeId, nullable = true]) => ({
      id,
      typeId,
      properties: {},
      nullable,
      primaryKey: false,
      name: id,
    })),
    attachment: `${TARGET_TABLE_NAME},EVENT_ID:EVENT_ID:EVENT_ID,EVENT_ID:varchar:false::64,PAYLOAD:varchar:false::4000`,
  };
}

function sourcePayload(config, kafkaConnectionId, existingId = '') {
  const name = config.sourceName;
  return topLevelMetadata({
    id: existingId || FIXED_SOURCE_ID,
    typeName: 'KafkaSource',
    beginningIndexType: 'earliest',
    parameters: {
      connectionId: kafkaConnectionId,
      contentType: 'JSON',
      lenient: 'true',
      multiLine: 'false',
      topicName: config.topic,
    },
    invalid: false,
    entityType: 'stream',
    producedShape: producedShape(),
    isWindowable: true,
  }, name, 'Asterion Telemetry Stream', 'Kafka stream of live Asterion telemetry events.');
}

function targetPayload(config, adbConnectionId, existingId = '') {
  const name = config.targetName;
  return topLevelMetadata({
    id: existingId || FIXED_TARGET_ID,
    typeName: 'JdbcTarget',
    parameters: {
      connectionId: adbConnectionId,
      isVectorInsert: false,
    },
    invalid: false,
    entityType: 'target',
    consumedShape: consumedShape(),
  }, name, 'Asterion Bronze Telemetry', 'Bronze ADB target table for replayed cooling telemetry loaded from OSA.');
}

function shapeMatches(actual, expected) {
  if (!actual || !expected) return false;
  if (actual.displayName !== expected.displayName || actual.attachment !== expected.attachment) return false;

  const actualFields = Array.isArray(actual.fields) ? actual.fields : [];
  return actualFields.length === expected.fields.length
    && expected.fields.every((expectedField, index) => {
      const actualField = actualFields[index] || {};
      return actualField.id === expectedField.id
        && actualField.typeId === expectedField.typeId
        && actualField.nullable === expectedField.nullable;
    });
}

function sourceMatchesDesired(source, config, kafkaConnectionId) {
  if (!source || source.typeName !== 'KafkaSource') return false;
  const parameters = source.parameters || {};
  return parameters.connectionId === kafkaConnectionId
    && parameters.contentType === 'JSON'
    && parameters.topicName === config.topic
    && parameters.bootstrapserver === undefined
    && source.beginningIndexType === 'earliest'
    && source.wname === config.sourceName
    && shapeMatches(source.producedShape, producedShape());
}

function targetMatchesDesired(target, config, adbConnectionId) {
  if (!target || target.typeName !== 'JdbcTarget') return false;
  return target.parameters?.connectionId === adbConnectionId
    && target.parameters?.isVectorInsert === false
    && target.wname === config.targetName
    && shapeMatches(target.consumedShape, consumedShape());
}

function sourceStage(config, sourceId, appId, stageId) {
  const sourceAlias = `S${sourceId}`;
  const outputChannelName = `sx_${config.pipelineName}_PeakGear_Demand_Signal_Stream_public`;
  return {
    type: 'SOURCE',
    id: stageId,
    metadata: metadata(config.sourceName, 'Asterion Telemetry Stream', ''),
    mode: 'NORMAL',
    errors: [],
    fields: STREAM_FIELDS.map(([id, typeId]) => ({
      id,
      alias: id,
      typeId,
      properties: {},
      nullable: false,
      primaryKey: false,
      fieldClass: 'SOURCE',
      operand: {
        fieldClass: 'SOURCE',
        fieldId: id,
        sourceAlias,
      },
      removedBySystem: false,
      removedByUser: false,
      preserved: false,
    })),
    config: {
      type: 'SOURCE',
      entityType: 'stream',
      sources: [{
        alias: sourceAlias,
        sourceId,
        type: 'EXTERNAL',
        displayName: 'Asterion Telemetry Stream',
        wname: config.sourceName,
        isWindowable: false,
        windowProfile: 'NONE',
        entityProfile: 'STREAM',
      }],
    },
    disabled: false,
    uiConfig: {
      table: { numberOfEvents: 100 },
      charts: [{ type: 'LINEAR' }, { type: 'SCATTER' }],
      view: { type: 'TABS' },
    },
    outputChannel: `/osa/services/events/${appId}?topic=${outputChannelName}`,
    outputChannelName,
    parents: [],
    leaf: false,
    parentCandidates: [],
    anchorId: '',
    icon: 'SOURCE_STREAM',
    sourceTypeName: 'KafkaSource',
    shapeIn: { fields: [] },
    deletedFields: {},
  };
}

function targetStage(config, targetId, appId, stageId, sourceStageId) {
  const outputChannelName = `sx_${config.pipelineName}_Write_to_Bronze_Telemetry_public`;
  const sourceShape = STREAM_FIELDS.map(([id, typeId]) => ({
    id,
    typeId,
    properties: {},
    nullable: false,
    primaryKey: false,
    name: id,
  }));

  return {
    type: 'TARGET',
    id: stageId,
    metadata: metadata('Write_to_Bronze_Telemetry', 'Write to Bronze Telemetry', ''),
    mode: 'NORMAL',
    errors: [],
    fields: TARGET_FIELDS.map(([id, typeId]) => ({
      id,
      alias: id,
      typeId,
      properties: {},
      nullable: false,
      primaryKey: false,
      fieldClass: 'INTERNAL',
      operand: {
        fieldClass: 'INTERNAL',
        sourceAlias: targetId,
        fieldId: id,
      },
      removedBySystem: false,
      removedByUser: false,
      preserved: false,
    })),
    bindings: {
      sourceBindings: {
        [TARGET_BINDING_ALIAS]: {
          sourceId: sourceStageId,
          bounded: STREAM_FIELDS.map(([id]) => ({ [id]: 3 })),
          unBounded: [],
        },
      },
      outputAliasMap: Object.fromEntries(TARGET_FIELDS.map(([id]) => [id, id])),
      localChanges: [],
    },
    deletedFields: {},
    config: {
      type: 'TARGET',
      targetId,
      mapping: TARGET_MAPPING,
      sources: [{
        alias: TARGET_BINDING_ALIAS,
        sourceId: sourceStageId,
        window: { id: 'unspecified' },
        type: 'INTERNAL',
        displayName: 'Asterion Telemetry Stream',
        isWindowable: true,
      }],
    },
    disabled: false,
    uiConfig: { table: { numberOfEvents: 100 } },
    outputChannel: `/osa/services/events/${appId}?topic=${outputChannelName}`,
    outputChannelName,
    parents: [sourceStageId],
    leaf: true,
    parentCandidates: [],
    icon: 'TARGET',
    status: '',
    shapeIn: { id: '', displayName: '', fields: sourceShape },
  };
}

function applicationPayload(config, sourceId, targetId, existing = null) {
  const id = existing?.id || null;
  const existingSourceStage = (existing?.stages || []).find((stage) => stage.type === 'SOURCE');
  const existingTargetStage = (existing?.stages || []).find((stage) => stage.type === 'TARGET');
  const sourceStageId = existingSourceStage?.id || crypto.randomUUID();
  const targetStageId = existingTargetStage?.id || crypto.randomUUID();
  const payload = topLevelMetadata({
    id,
    typeName: 'APPLICATION',
    invalid: false,
    entityType: 'application',
    clientVersion: Number(existing?.clientVersion || 0) + 1,
    type: 'APPLICATION',
    activeStageId: targetStageId,
    errors: [],
    stages: [
      sourceStage(config, sourceId, id, sourceStageId),
      targetStage(config, targetId, id, targetStageId, sourceStageId),
    ],
    isWindowable: true,
  }, config.pipelineName, 'Asterion Real-Time Telemetry Pipeline', 'Streams Asterion Kafka telemetry into the AI Lakehouse ADB target.');

  if (existing?.originalVersion) payload.originalVersion = existing.originalVersion;
  return payload;
}

async function findByName(api, path, expectedName) {
  const response = await api.get(path);
  const rows = Array.isArray(response?.data) ? response.data : [];
  return rows.find((item) => [item.wname, item.name, item.displayName, item.metadata?.name, item.metadata?.displayName]
    .filter(Boolean)
    .includes(expectedName)) || null;
}

async function findCatalogEntity(api, expectedName, expectedEntityType) {
  const response = await api.get('catalog/entities?offset=0&limit=100');
  const rows = Array.isArray(response?.data?.list) ? response.data.list : [];
  return rows.find((item) => item.entityType === expectedEntityType
    && [item.wname, item.displayName].includes(expectedName)) || null;
}

async function ensureKafkaTopic(config) {
  const response = await rawRequest(`${config.signalGeneratorUrl}/topic`, {
    method: 'POST',
    timeoutMs: config.osa.timeoutMs,
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const payload = parseJson(response.body);
  if (response.statusCode >= 400 || payload?.ok !== true) {
    throw new Error(`Kafka topic ${config.osa.topic} preparation failed`);
  }
  return payload;
}

async function ensureKafkaConnection(api, config) {
  const existing = await findByName(api, 'connections/type/KafkaConnection', config.kafkaConnectionName);
  if (existing?.id) return existing;

  const payload = topLevelMetadata({
    id: null,
    typeName: 'KafkaConnection',
    parameters: {
      usebootstrap: true,
      bootstrapserver: config.kafkaBootstrap,
      zookeeper: '',
      securityType: [],
    },
  }, config.kafkaConnectionName, 'Asterion Kafka', 'Kafka connection for Asterion telemetry replay.');

  const response = await api.post('connections', payload);
  return response?.data || payload;
}

async function getRequiredAdbConnection(api, config) {
  const existing = await findByName(api, 'connections/type/DatabaseConnection', config.adbConnectionName);
  if (!existing?.id) {
    throw new Error(`OSA ADB connection ${config.adbConnectionName} is not available yet`);
  }
  return existing;
}

async function ensureSource(api, config, kafkaConnectionId) {
  const existing = await findByName(api, 'sources', config.sourceName);
  if (sourceMatchesDesired(existing, config, kafkaConnectionId)) return existing;

  const payload = sourcePayload(config, kafkaConnectionId, existing?.id);
  const response = existing?.id
    ? await api.put(`sources/${existing.id}`, payload)
    : await api.post('sources', payload);
  assertOsaSuccess(response, `OSA source ${config.sourceName} update`);
  return unwrapOsaData(response) || existing || payload;
}

async function ensureTarget(api, config, adbConnectionId, { forceRefresh = false } = {}) {
  const existing = await findByName(api, 'targets', config.targetName);

  // A target edit makes OSA rediscover the JDBC table metadata. Do it for a
  // newly created or changed target, but never repeat it for an unchanged
  // retry: OSA treats every further edit as another DB-target modification.
  if (!forceRefresh && targetMatchesDesired(existing, config, adbConnectionId)) return existing;

  const payload = targetPayload(config, adbConnectionId, existing?.id);
  if (existing?.id) {
    const response = await api.put(`targets/${existing.id}`, payload);
    assertOsaSuccess(response, `OSA target ${config.targetName} update`);
    return unwrapOsaData(response) || existing || payload;
  }

  const createResponse = await api.post('targets', payload);
  assertOsaSuccess(createResponse, `OSA target ${config.targetName} create`);
  const created = unwrapOsaData(createResponse) || payload;
  const targetId = created?.id || payload.id;
  const refreshResponse = await api.put(`targets/${targetId}`, targetPayload(config, adbConnectionId, targetId));
  assertOsaSuccess(refreshResponse, `OSA target ${config.targetName} metadata refresh`);
  return unwrapOsaData(refreshResponse) || created;
}

async function recreateTargetAndApplication(api, config, adbConnectionId, existingApplication, target) {
  // OSA-01213 is not cleared by a no-op PUT. Remove the invalid draft and its
  // JDBC target, then create both with new identities so OSA rediscovers the
  // target table metadata before publication.
  if (existingApplication?.id) {
    const response = await api.delete(`applications/${existingApplication.id}`);
    assertOsaSuccess(response, `OSA application ${config.pipelineName} delete`);
    await delay(Number(process.env.OSA_STREAMING_APPLICATION_DELETE_SETTLE_MS || 5000));
  }
  if (target?.id) {
    const response = await api.delete(`targets/${target.id}`);
    assertOsaSuccess(response, `OSA target ${config.targetName} delete`);
    await delay(Number(process.env.OSA_STREAMING_TARGET_DELETE_SETTLE_MS || 5000));
  }

  const replacement = targetPayload(config, adbConnectionId, crypto.randomUUID());
  const response = await api.post('targets', replacement);
  assertOsaSuccess(response, `OSA target ${config.targetName} recreate`);
  return unwrapOsaData(response) || replacement;
}

function requiresTargetRefresh(error) {
  return /OSA-01213\b[\s\S]*DB Connection\/table modified/i.test(String(error?.message || error));
}

async function unpublishExistingApplication(api, config) {
  const existing = await getExistingApplication(api, config);

  if (!existing?.id) return existing;

  // A failed OSA publish can leave a Draft Spark application running even
  // though isPublished is false. Explicitly undeploy it before publishing
  // again, otherwise the next publish competes with that Draft run for the
  // single local Spark worker and fails with OSA-02503.
  const response = await api.patch(`applications/${existing.id}`, {
    published: false,
    deployDraft: false,
  });
  assertOsaSuccess(response, `OSA application ${config.pipelineName} unpublish`);

  const timeoutAttempts = Number(process.env.OSA_STREAMING_UNPUBLISH_MAX_ATTEMPTS || 40);
  const retryMs = Number(process.env.OSA_STREAMING_UNPUBLISH_RETRY_MS || 3000);
  for (let attempt = 0; attempt < timeoutAttempts; attempt += 1) {
    if (!(await sparkApplicationIsRunning(config, existing.id))) return existing;
    await delay(retryMs);
  }

  throw new Error(`OSA application ${config.pipelineName} did not release its Draft Spark allocation`);
}

async function getApplicationCatalogEntity(api, config) {
  const entity = await findCatalogEntity(api, config.pipelineName, 'application');
  return entity;
}

async function getExistingApplication(api, config) {
  const entity = await getApplicationCatalogEntity(api, config);
  const existingId = entity?.name || FIXED_APPLICATION_ID;
  const existingResponse = await api.get(`applications/${existingId}`, { optional: true });
  const application = existingResponse?.data || null;
  if (application && entity) application.catalog = entity;
  return application;
}

function applicationMatchesDesired(application, sourceId, targetId) {
  if (!application) return false;

  const source = (application.stages || []).find((stage) => stage.type === 'SOURCE');
  const target = (application.stages || []).find((stage) => stage.type === 'TARGET');
  const sourceConfig = source?.config?.sources?.[0] || {};
  const targetConfig = target?.config || {};
  const targetSource = targetConfig.sources?.[0] || {};
  const mapping = targetConfig.mapping || {};

  return source?.id
    && target?.id
    && sourceConfig.sourceId === sourceId
    && targetConfig.targetId === targetId
    && targetSource.sourceId === source.id
    && target?.metadata?.displayName === 'Write to Bronze Telemetry'
    && Object.entries(TARGET_MAPPING).every(([targetField, sourceField]) => mapping[targetField] === sourceField);
}

async function fetchSparkStatus(config) {
  if (!config.sparkStatusUrl) return null;
  try {
    const response = await rawRequest(config.sparkStatusUrl, {
      timeoutMs: Math.min(config.timeoutMs || 15000, 15000),
    });
    return parseJson(response.body);
  } catch {
    return null;
  }
}

async function sparkApplicationIsRunning(config, applicationId) {
  const status = await fetchSparkStatus(config);
  const activeApps = Array.isArray(status?.activeapps) ? status.activeapps : [];
  const normalizedId = cleanText(applicationId).replace(/-/g, '_');

  return activeApps.some((app) => {
    const name = cleanText(app?.name);
    const state = cleanText(app?.state).toUpperCase();
    return state === 'RUNNING'
      && name.includes(normalizedId)
      && (name.endsWith('_public') || name.endsWith('_draft'));
  });
}

async function confirmApplicationPublished(api, config, applicationId, action) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const response = await api.get(`applications/${applicationId}`, { optional: true });
    const application = response?.data || null;
    const publishedPipelines = unwrapOsaData(await api.getPublishedPipelines());
    const pipelineRows = Array.isArray(publishedPipelines)
      ? publishedPipelines
      : Array.isArray(publishedPipelines?.list)
        ? publishedPipelines.list
        : [];
    const publishedPipeline = pipelineRows.find((pipeline) => pipeline?.id === applicationId
      && pipeline?.published === true);
    const entity = await findCatalogEntity(api, application?.wname || application?.metadata?.name || applicationId, 'application');
    if (application?.isPublished === true
      && publishedPipeline
      && (entity?.running === true || await sparkApplicationIsRunning(config, applicationId))) {
      if (entity) application.catalog = entity;
      return application;
    }
    await delay(3000);
  }

  throw new Error(`${action} did not start ${applicationId}`);
}

async function ensureApplication(api, config, sourceId, targetId, existing = null) {
  existing = existing || (await getExistingApplication(api, config));

  if (existing) {
    let updated = existing;
    if (!applicationMatchesDesired(existing, sourceId, targetId)) {
      const payload = applicationPayload(config, sourceId, targetId, existing);
      const updatedResponse = await api.put(`applications/${existing.id}`, payload);
      assertOsaSuccess(updatedResponse, `OSA application ${config.pipelineName} update`);
      updated = unwrapOsaData(updatedResponse) || payload;
    }

    const propertiesResponse = await api.put(`applications/${existing.id}/properties`, PIPELINE_PROPERTIES);
    assertOsaSuccess(propertiesResponse, `OSA application ${config.pipelineName} properties update`);

    const publishResponse = await api.publishPipeline(existing.id);
    assertOsaSuccess(publishResponse, `OSA application ${config.pipelineName} publish`);
    const published = await confirmApplicationPublished(api, config, existing.id, `OSA application ${config.pipelineName} publish`)
      || unwrapOsaData(publishResponse)
      || updated;
    return {
      application: published,
      created: false,
      published: published?.isPublished === true,
      reused: true,
    };
  }

  const payload = applicationPayload(config, sourceId, targetId, existing);
  const response = await api.post('applications', payload);
  assertOsaSuccess(response, `OSA application ${config.pipelineName} create`);
  const application = unwrapOsaData(response) || payload;
  const applicationId = application.id || payload.id;

  const propertiesResponse = await api.put(`applications/${applicationId}/properties`, PIPELINE_PROPERTIES);
  assertOsaSuccess(propertiesResponse, `OSA application ${config.pipelineName} properties update`);
  const publishResponse = await api.publishPipeline(applicationId);
  assertOsaSuccess(publishResponse, `OSA application ${config.pipelineName} publish`);
  const published = await confirmApplicationPublished(api, config, applicationId, `OSA application ${config.pipelineName} publish`)
    || unwrapOsaData(publishResponse)
    || application;

  return {
    application: { ...published, id: applicationId },
    created: !existing,
    published: published?.isPublished === true,
  };
}

async function ensureOsaStreamingPipeline(config) {
  const api = new OsaApi(config.osa);
  await api.login();

  const kafkaConnection = await ensureKafkaConnection(api, config.osa);
  const adbConnection = await getRequiredAdbConnection(api, config.osa);

  const existingSource = await findByName(api, 'sources', config.osa.sourceName);
  const existingTarget = await findByName(api, 'targets', config.osa.targetName);
  const existingApplication = await getExistingApplication(api, config.osa);
  if (existingApplication?.isPublished === true
    && existingSource?.id
    && existingTarget?.id
    && applicationMatchesDesired(existingApplication, existingSource.id, existingTarget.id)) {
    return {
      ok: true,
      kafkaConnectionId: kafkaConnection.id,
      adbConnectionId: adbConnection.id,
      sourceId: existingSource.id,
      targetId: existingTarget.id,
      applicationId: existingApplication.id,
      published: true,
      reused: true,
    };
  }

  if (existingApplication) {
    await unpublishExistingApplication(api, config.osa);
  }

  const source = await ensureSource(api, config.osa, kafkaConnection.id);
  let target = await ensureTarget(api, config.osa, adbConnection.id);
  let application;
  try {
    application = await ensureApplication(api, config.osa, source.id, target.id, existingApplication);
  } catch (error) {
    if (!requiresTargetRefresh(error) || refreshedTargetIds.has(target.id)) throw error;

    // A target PUT can be accepted as a no-op, leaving OSA-01213 in place.
    // Rebuild the affected draft and target once so OSA rediscovers the JDBC
    // table with a new target identity.
    refreshedTargetIds.add(target.id);
    target = await recreateTargetAndApplication(api, config.osa, adbConnection.id, existingApplication, target);
    await delay(Number(process.env.OSA_STREAMING_TARGET_REFRESH_SETTLE_MS || 15000));
    application = await ensureApplication(api, config.osa, source.id, target.id);
  }

  return {
    ok: true,
    kafkaConnectionId: kafkaConnection.id,
    adbConnectionId: adbConnection.id,
    sourceId: source.id,
    targetId: target.id,
    applicationId: application.application.id,
    published: application.published,
  };
}

async function runOsaStreamingDeploymentSetup({ logger = console } = {}) {
  const config = getSetupConfig();
  if (!config.enabled) {
    return { ok: true, skipped: true, reason: 'disabled' };
  }
  if (!config.osa.adminPassword) {
    throw new Error('Set GGSA_ADMIN_PASSWORD before configuring Stream Analytics.');
  }
  await ensureStreamingLakehouseObjects();
  await ensureKafkaTopic(config);
  const osa = await ensureOsaStreamingPipeline(config);
  logger.log(`[startup] OSA streaming pipeline ready (${osa.applicationId})`);
  return { ok: true, osa };
}

function scheduleOsaStreamingDeploymentSetup({ logger = console } = {}) {
  const config = getSetupConfig();
  if (!config.enabled) return;

  const maxAttempts = Number(process.env.OSA_STREAMING_SETUP_MAX_ATTEMPTS || 60);
  const intervalMs = Number(process.env.OSA_STREAMING_SETUP_INTERVAL_MS || 15000);
  const initialDelayMs = Number(process.env.OSA_STREAMING_SETUP_INITIAL_DELAY_MS || 5000);
  const runId = crypto.randomUUID();
  let attempt = 0;

  const run = async () => {
    attempt += 1;
    try {
      const result = await runOsaStreamingDeploymentSetup({ logger });
      if (result.skipped) {
        logger.log(`[startup] OSA streaming setup skipped: ${result.reason}`);
      }
    } catch (err) {
      if (attempt < maxAttempts) {
        logger.warn(`[startup] OSA streaming setup attempt ${attempt}/${maxAttempts} failed: ${err.message}`);
        setTimeout(run, intervalMs).unref();
        return;
      }
      logger.error(`[startup] OSA streaming setup failed after ${maxAttempts} attempts (${runId}): ${err.message}`);
    }
  };

  setTimeout(run, initialDelayMs).unref();
}

async function getOsaStreamingStatus() {
  const { osa } = getSetupConfig();
  if (!osa.adminPassword) return { configured: false };
  const api = new OsaApi({ ...osa, timeoutMs: 8000 });
  await api.login();
  const application = await getExistingApplication(api, osa);
  if (!application) return { configured: true, deployed: false, name: osa.pipelineName };
  return {
    configured: true,
    name: osa.pipelineName,
    id: application.id,
    deployed: application.isPublished === true,
    running: application.catalog?.running === true || await sparkApplicationIsRunning(osa, application.id),
  };
}

module.exports = {
  getOsaStreamingStatus,
  ensureOsaStreamingPipeline,
  ensureStreamingLakehouseObjects,
  runOsaStreamingDeploymentSetup,
  scheduleOsaStreamingDeploymentSetup,
};
