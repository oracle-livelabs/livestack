const db = require('../config/database');
const selectAiObjects = require('../../db/schema/select_ai_objects.json');

const DEFAULT_APP_SCHEMA = 'PG';
const DEFAULT_PROFILE_NAME = 'PG_GENAI_PROFILE';
const DEFAULT_CREDENTIAL_NAME = 'PG_OCI_GENAI_CRED';
const DEFAULT_MODEL = 'cohere.command-a-03-2025';
const DEFAULT_EMBEDDING_MODEL = 'cohere.embed-v4.0';
const DEFAULT_FALLBACK_MODELS = [];
const STATUS_CACHE_TTL_MS = 2 * 60 * 1000;
const STATUS_FAILURE_TTL_MS = 5 * 1000;
const DEFAULT_CALL_TIMEOUT_MS = 120 * 1000;
const QUESTION_CALL_TIMEOUT_MS = 60 * 1000;
const CALL_TIMEOUT_CODES = new Set(['NJS-123', 'DPI-1067']);

const statusCache = {
  expiresAt: 0,
  value: null,
  promise: null,
};

function cleanText(value) {
  if (Array.isArray(value)) return cleanText(value[0]);
  return String(value || '').trim();
}

function firstNonEmpty(...values) {
  return values.map(cleanText).find(Boolean) || '';
}

function envFlagEnabled(name, defaultValue = true) {
  const rawValue = process.env[name];
  if (rawValue === undefined || rawValue === null || rawValue === '') return defaultValue;
  return !['0', 'false', 'no', 'off'].includes(String(rawValue).trim().toLowerCase());
}

function normalizePrivateKey(value) {
  return cleanText(value).replace(/\\n/g, '\n');
}

function normalizeRuntimeName(value, fallback) {
  return firstNonEmpty(value, fallback).toUpperCase();
}

function splitCsv(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function uniqueList(values) {
  const seen = new Set();
  return values.filter((value) => {
    const key = String(value || '').toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function objectListMatchesSchema(value, schemaName) {
  const expectedSchema = cleanText(schemaName).toUpperCase();
  if (!expectedSchema || !value) return false;

  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed) || parsed.length !== selectAiObjects.length) return false;
    const actual = new Set(parsed.map((entry) =>
      `${cleanText(entry?.owner).toUpperCase()}.${cleanText(entry?.name).toUpperCase()}`));
    return actual.size === selectAiObjects.length
      && selectAiObjects.every((name) => actual.has(`${expectedSchema}.${name}`));
  } catch (_) { return false; }
}

function profileObjectList(schemaName) {
  return selectAiObjects.map((name) => ({ owner: schemaName, name }));
}

function resolveSelectAiConfig() {
  const autoSetupEnabled = envFlagEnabled(
    'APP_AI_PROFILE_AUTO_SETUP',
    envFlagEnabled('PG_AI_PROFILE_AUTO_SETUP', true)
  );
  const user = normalizeRuntimeName(process.env.ORACLE_USER, DEFAULT_APP_SCHEMA);
  const profileName = normalizeRuntimeName(
    firstNonEmpty(process.env.APP_AI_PROFILE_NAME, process.env.SELECT_AI_PROFILE_NAME, process.env.OCI_AI_PROFILE_NAME),
    DEFAULT_PROFILE_NAME
  );
  const credentialName = normalizeRuntimeName(
    firstNonEmpty(process.env.APP_AI_CREDENTIAL_NAME, process.env.SELECT_AI_CREDENTIAL_NAME, process.env.OCI_GENAI_CREDENTIAL_NAME),
    DEFAULT_CREDENTIAL_NAME
  );
  const region = firstNonEmpty(process.env.OCI_REGION, process.env.AI_ENDPOINT_REGION, process.env.REGION_IDENTIFIER);

  return {
    enabledByConfig: autoSetupEnabled,
    profileName,
    credentialName,
    user,
    provider: 'OCI GenAI',
    model: firstNonEmpty(process.env.OCI_GENAI_MODEL, DEFAULT_MODEL),
    embeddingModel: firstNonEmpty(process.env.OCI_GENAI_EMBEDDING_MODEL, DEFAULT_EMBEDDING_MODEL),
    fallbackModels: uniqueList([
      ...splitCsv(process.env.SELECT_AI_FALLBACK_MODELS),
      ...DEFAULT_FALLBACK_MODELS,
    ]),
    region,
    compartmentId: firstNonEmpty(process.env.OCI_COMPARTMENT_ID, process.env.COMPARTMENT_OCID),
    userOcid: firstNonEmpty(process.env.OCI_USER_OCID, process.env.USER_OCID, process.env.user),
    tenancyOcid: firstNonEmpty(process.env.OCI_TENANCY_OCID, process.env.TENANCY_OCID, process.env.tenancy),
    fingerprint: firstNonEmpty(process.env.OCI_FINGERPRINT, process.env.PEM_KEY_FINGERPRINT, process.env.fingerprint),
    privateKey: normalizePrivateKey(firstNonEmpty(process.env.OCI_PRIVATE_KEY, process.env.PEM_SINGLE_LINE, process.env.PEM_KEY)),
  };
}

function getModelCandidates(config) {
  return uniqueList([config.model, ...(config.fallbackModels || [])]);
}

function getMissingProfileConfig(config) {
  return ['region', 'compartmentId', 'userOcid', 'tenancyOcid', 'fingerprint', 'privateKey']
    .filter((field) => !config[field]);
}

function buildUnavailableStatus(reason, details = {}) {
  const config = resolveSelectAiConfig();
  return {
    available: false,
    connected: false,
    reason,
    profileName: config.profileName,
    user: config.user,
    model: config.model,
    provider: config.provider,
    runtime: 'unavailable',
    ...details,
  };
}

function selectAiTimeout(phase, cause) {
  return Object.assign(new Error('Oracle Select AI took too long to respond. Try again shortly.', { cause }), {
    statusCode: 504,
    code: cause?.code || 'SELECT_AI_TIMEOUT',
    phase,
  });
}

async function timedPhase(phase, callback) {
  const started = performance.now();
  let outcome = 'ok';
  try {
    return await callback();
  } catch (error) {
    outcome = error.code || 'error';
    if (CALL_TIMEOUT_CODES.has(error.code)) throw selectAiTimeout(phase, error);
    throw error;
  } finally {
    console.info(`Select AI phase=${phase} outcome=${outcome} elapsedMs=${Math.round(performance.now() - started)}`);
  }
}

async function withAppConnection(callback, signal, defaultCallTimeoutMs = DEFAULT_CALL_TIMEOUT_MS) {
  signal?.throwIfAborted();
  const connection = await timedPhase('pool_acquire', () => db.getConnection());
  let previousCallTimeout;
  let cancellation;
  const cancel = () => {
    cancellation = connection.break().catch(error => {
      console.warn('Select AI database cancellation failed:', error.code || 'unknown');
    });
  };
  try {
    signal?.throwIfAborted();
    previousCallTimeout = connection.callTimeout;
    const timeoutMs = Number(process.env.SELECT_AI_CALL_TIMEOUT_MS);
    connection.callTimeout = Number.isSafeInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 2147483647
      ? timeoutMs
      : defaultCallTimeoutMs;
    signal?.addEventListener('abort', cancel, { once: true });
    return await callback(connection, resolveSelectAiConfig());
  } finally {
    signal?.removeEventListener('abort', cancel);
    try {
      await cancellation;
      if (previousCallTimeout !== undefined) connection.callTimeout = previousCallTimeout;
    } catch (error) {
      console.warn('Select AI database cleanup failed:', error.code || 'unknown');
    } finally {
      try { await connection.close(); } catch (_) { /* ignore close failures */ }
    }
  }
}

async function readLobValue(value) {
  if (value && typeof value.getData === 'function') {
    return value.getData();
  }
  return value;
}

function stripCodeFences(text) {
  const value = String(text || '').trim();
  const fenced = value.match(/```(?:sql)?\s*([\s\S]*?)```/i);
  return (fenced?.[1] || value).trim();
}

function sanitizeGeneratedSql(sql) {
  let value = stripCodeFences(sql)
    .replace(/^SQL\s*(?:Query|Statement)?\s*:\s*/i, '')
    .trim();
  const statementStart = value.match(/\b(WITH|SELECT)\b/i);
  if (statementStart && statementStart.index > 0) {
    value = value.slice(statementStart.index).trim();
  }
  return value.replace(/;+\s*$/g, '').trim();
}

function validateGeneratedSql(sql, schemaName = DEFAULT_APP_SCHEMA) {
  const normalized = sanitizeGeneratedSql(sql);
  if (!normalized) {
    return { ok: false, reason: 'No SQL generated.' };
  }
  if (!/^(SELECT|WITH)\b/i.test(normalized)) {
    return { ok: false, reason: 'Only SELECT or WITH statements are allowed.' };
  }
  if (/[;]|\-\-|\/\*|\*\//.test(normalized)) {
    return { ok: false, reason: 'Comments and multiple statements are not allowed.' };
  }
  if (/\b(INSERT|UPDATE|DELETE|MERGE|ALTER|DROP|TRUNCATE|GRANT|REVOKE|CREATE|DECLARE|BEGIN|COMMIT|ROLLBACK|CALL|EXECUTE)\b/i.test(normalized)) {
    return { ok: false, reason: 'Write operations and PL/SQL are not allowed.' };
  }
  if (/\b(DBMS_|UTL_|SYS\.|DBA_|ALL_|USER_|V\$)\b/i.test(normalized)) {
    return { ok: false, reason: 'System packages and metadata views are not allowed.' };
  }

  const schema = cleanText(schemaName).toUpperCase();
  const fromJoinRegex = /\b(?:from|join)\s+((?:"[^"]+"|[A-Za-z][A-Za-z0-9_$#]*)(?:\s*\.\s*(?:"[^"]+"|[A-Za-z][A-Za-z0-9_$#]*))?)/gi;
  let match;
  while ((match = fromJoinRegex.exec(normalized)) !== null) {
    const identifier = match[1].replace(/\s+/g, '');
    const parts = identifier.split('.');
    if (parts.length > 1) {
      const owner = parts[0].replace(/"/g, '').toUpperCase();
      if (owner && owner !== schema) {
        return { ok: false, reason: `Query referenced unsupported schema: ${owner}` };
      }
    }
  }

  return { ok: true, sql: normalized };
}

async function generateWithDbmsCloudAi(connection, { prompt, profileName, action }) {
  const result = await connection.execute(
    `SELECT DBMS_CLOUD_AI.GENERATE(
              prompt       => :prompt,
              profile_name => :profileName,
              action       => :action
            ) AS response
     FROM dual`,
    {
      prompt,
      profileName,
      action,
    },
    {
      outFormat: db.oracledb.OUT_FORMAT_OBJECT,
      fetchInfo: { RESPONSE: { type: db.oracledb.STRING } },
    }
  );
  return cleanText(await readLobValue(result.rows?.[0]?.RESPONSE));
}

async function fetchAvailablePackages(connection) {
  const result = await connection.execute(
    `SELECT object_name
     FROM all_objects
     WHERE owner IN ('SYS', 'C##CLOUD$SERVICE')
       AND object_type = 'PACKAGE'
       AND object_name IN ('DBMS_CLOUD', 'DBMS_CLOUD_AI')
     UNION
     SELECT s.synonym_name AS object_name
     FROM all_synonyms s
     JOIN all_objects o
       ON o.owner = s.table_owner
      AND o.object_name = s.table_name
     WHERE s.owner IN ('PUBLIC', 'C##CLOUD$SERVICE')
       AND s.table_owner IN ('SYS', 'C##CLOUD$SERVICE')
       AND s.synonym_name IN ('DBMS_CLOUD', 'DBMS_CLOUD_AI')
       AND o.object_type = 'PACKAGE'`,
    {},
    { outFormat: db.oracledb.OUT_FORMAT_OBJECT }
  );
  return new Set((result.rows || []).map((row) => String(row.OBJECT_NAME || '').toUpperCase()));
}

async function fetchProfileStatus(connection, config) {
  const profileResult = await connection.execute(
    `SELECT profile_name, status
     FROM user_cloud_ai_profiles
     WHERE profile_name = :profileName`,
    { profileName: config.profileName },
    { outFormat: db.oracledb.OUT_FORMAT_OBJECT }
  );
  const profileRow = profileResult.rows?.[0];
  if (!profileRow) return null;

  const attributeResult = await connection.execute(
    `SELECT attribute_name, attribute_value
     FROM user_cloud_ai_profile_attributes
     WHERE profile_name = :profileName
       AND attribute_name IN ('model', 'embedding_model', 'region', 'object_list')`,
    { profileName: config.profileName },
    {
      outFormat: db.oracledb.OUT_FORMAT_OBJECT,
      fetchInfo: { ATTRIBUTE_VALUE: { type: db.oracledb.STRING } },
    }
  );
  const attributes = {};
  for (const row of attributeResult.rows || []) {
    attributes[String(row.ATTRIBUTE_NAME || '').toLowerCase()] = cleanText(row.ATTRIBUTE_VALUE);
  }

  const model = attributes.model || '';
  const embeddingModel = attributes.embedding_model || '';
  const region = attributes.region || '';
  const enabled = String(profileRow.STATUS || '').toUpperCase() === 'ENABLED';
  const objectListMatches = objectListMatchesSchema(attributes.object_list, config.user);
  const profileSettingsMatch = enabled
    && (!config.model || model === config.model)
    && (!config.embeddingModel || embeddingModel === config.embeddingModel)
    && (!config.region || region === config.region);
  const needsReconcile = !profileSettingsMatch || !objectListMatches;

  return {
    available: enabled && !needsReconcile,
    connected: enabled && !needsReconcile,
    profileName: profileRow.PROFILE_NAME,
    status: profileRow.STATUS,
    user: config.user,
    provider: config.provider,
    runtime: enabled && !needsReconcile ? 'select_ai' : 'unavailable',
    model: model || config.model,
    embeddingModel: embeddingModel || config.embeddingModel,
    region: region || config.region,
    attributes,
    objectListMatches,
    profileSettingsMatch,
    needsReconcile,
  };
}

async function createOrReplaceProfile(connection, config) {
  const profileAttributes = JSON.stringify({
    provider: 'oci',
    credential_name: config.credentialName,
    comments: true,
    oci_compartment_id: config.compartmentId,
    region: config.region,
    model: config.model,
    embedding_model: config.embeddingModel,
    oci_apiformat: 'COHERE',
    temperature: 0,
    object_list: profileObjectList(config.user),
  });

  await connection.execute(
    `BEGIN
       BEGIN
         DBMS_CLOUD.DROP_CREDENTIAL(credential_name => :credentialName);
       EXCEPTION
         WHEN OTHERS THEN NULL;
       END;
       DBMS_CLOUD.CREATE_CREDENTIAL(
         credential_name => :credentialName,
         user_ocid       => :userOcid,
         tenancy_ocid    => :tenancyOcid,
         private_key     => :privateKey,
         fingerprint     => :fingerprint
       );
     END;`,
    {
      credentialName: config.credentialName,
      userOcid: config.userOcid,
      tenancyOcid: config.tenancyOcid,
      privateKey: config.privateKey,
      fingerprint: config.fingerprint,
    }
  );

  await connection.execute(
    `BEGIN
       BEGIN
         DBMS_CLOUD_AI.DROP_PROFILE(profile_name => :profileName, force => TRUE);
       EXCEPTION
         WHEN OTHERS THEN NULL;
       END;
       DBMS_CLOUD_AI.CREATE_PROFILE(
         profile_name => :profileName,
         attributes   => :profileAttributes
       );
       BEGIN
         DBMS_CLOUD_AI.ENABLE_PROFILE(:profileName);
       EXCEPTION
         WHEN OTHERS THEN NULL;
       END;
     END;`,
    {
      profileName: config.profileName,
      profileAttributes,
    }
  );
}

async function verifyProfileConnection(connection, config) {
  const response = await generateWithDbmsCloudAi(connection, {
    prompt: 'Reply with the single word CONNECTED and no other text.',
    profileName: config.profileName,
    action: 'chat',
  });
  return /CONNECTED/i.test(response);
}

async function ensureRuntimeStatus(connection, config) {
  if (!config.enabledByConfig) {
    return buildUnavailableStatus('disabled');
  }

  const packages = await fetchAvailablePackages(connection);
  const missingPackages = ['DBMS_CLOUD', 'DBMS_CLOUD_AI'].filter((name) => !packages.has(name));
  if (missingPackages.length) {
    return buildUnavailableStatus('missing_database_packages', { missingPackages });
  }

  const missingConfig = getMissingProfileConfig(config);
  if (missingConfig.length) {
    return buildUnavailableStatus('missing_config', { missing: missingConfig });
  }

  const errors = [];
  for (const model of getModelCandidates(config)) {
    const candidateConfig = { ...config, model };
    try {
      let status = await fetchProfileStatus(connection, candidateConfig);
      if (!status || status.needsReconcile) {
        if (status?.profileSettingsMatch && !status.objectListMatches) {
          await connection.execute(
            `BEGIN DBMS_CLOUD_AI.SET_ATTRIBUTE(profile_name => :profileName,
              attribute_name => 'object_list', attribute_value => :objectList); END;`,
            { profileName: config.profileName, objectList: JSON.stringify(profileObjectList(config.user)) }
          );
        } else {
          await createOrReplaceProfile(connection, candidateConfig);
        }
        status = await fetchProfileStatus(connection, candidateConfig);
      }

      if (status?.available) {
        return {
          ...status,
          verified: false,
          credentialName: config.credentialName,
          configuredModel: config.model,
        };
      }
      errors.push({ model, reason: 'profile_not_enabled', status });
    } catch (error) {
      if (CALL_TIMEOUT_CODES.has(error.code)) throw error;
      errors.push({ model, reason: 'profile_setup_failed', error: error.message, code: error.code, errorNum: error.errorNum });
    }
  }

  const lastError = errors.at(-1) || {};
  return buildUnavailableStatus(lastError.reason || 'profile_not_enabled', {
    error: lastError.error,
    code: lastError.code,
    errorNum: lastError.errorNum,
    attemptedModels: errors,
  });
}

async function fetchProfileMetadata(force) {
  if (statusCache.promise) return statusCache.promise;
  if (!force && statusCache.value && statusCache.expiresAt > Date.now()) return statusCache.value;

  statusCache.promise = (async () => {
    let status;
    try {
      status = await withAppConnection((connection, config) =>
        timedPhase('profile_metadata', () => ensureRuntimeStatus(connection, config))
      );
    } catch (error) {
      status = buildUnavailableStatus(error.statusCode === 504 ? 'profile_metadata_timeout' : 'connection_failed', {
        error: error.message,
        code: error.code,
        errorNum: error.errorNum,
      });
    }
    statusCache.value = status;
    statusCache.expiresAt = Date.now() + (status.available ? STATUS_CACHE_TTL_MS : STATUS_FAILURE_TTL_MS);
    return status;
  })();

  try {
    return await statusCache.promise;
  } finally {
    statusCache.promise = null;
  }
}

async function fetchRuntimeStatus({ force = false, verify = false } = {}) {
  const status = await fetchProfileMetadata(force);
  if (!verify || !status.available) return status;

  try {
    const verified = await withAppConnection((connection, config) =>
      timedPhase('profile_probe', () => verifyProfileConnection(connection, config))
    );
    if (verified) return { ...status, verified: true, verifiedAt: new Date().toISOString() };
    return buildUnavailableStatus('profile_health_check_failed');
  } catch (error) {
    return buildUnavailableStatus('profile_health_check_failed', {
      error: error.message,
      code: error.code,
      errorNum: error.errorNum,
    });
  }
}

function selectAiProfileToCatalogEntry(status) {
  return {
    name: status.profileName,
    status: 'ENABLED',
    model: status.model || DEFAULT_MODEL,
    provider: 'OCI GenAI',
    type: 'Oracle Select AI',
    description: `DBMS_CLOUD_AI profile for ${status.user || DEFAULT_APP_SCHEMA}`,
    runtime: 'select_ai',
    runtimeLabel: 'Oracle Select AI',
  };
}

async function getAvailableProfiles() {
  const status = await fetchRuntimeStatus();
  if (status.available) {
    return {
      profiles: [selectAiProfileToCatalogEntry(status)],
      activeProfile: status.profileName,
      runtime: status,
    };
  }

  return {
    profiles: [],
    activeProfile: null,
    runtime: status,
  };
}

function isSelectAiAvailableStatus(status) {
  return Boolean(status?.available && status.connected && status.profileName);
}

async function executeGeneratedSql(connection, sql, { maxRows = 200, schemaName = DEFAULT_APP_SCHEMA } = {}) {
  const validation = validateGeneratedSql(sql, schemaName);
  if (!validation.ok) {
    const error = new Error(validation.reason);
    error.isUserQueryError = true;
    error.sql = sanitizeGeneratedSql(sql);
    throw error;
  }

  const result = await connection.execute(validation.sql, {}, {
    outFormat: db.oracledb.OUT_FORMAT_OBJECT,
    maxRows,
  });

  const rows = [];
  for (const row of result.rows || []) {
    const processedRow = {};
    for (const [key, value] of Object.entries(row)) {
      processedRow[key] = await readLobValue(value);
    }
    rows.push(processedRow);
  }

  return {
    columns: (result.metaData || []).map((column) => column.name),
    rows,
    rowCount: rows.length,
    sql: validation.sql,
  };
}

async function runSelectAiQuestion(question, { mode = 'narrate', showSql = true, maxRows = 200, signal, reviewed } = {}) {
  signal?.throwIfAborted();
  const status = await fetchRuntimeStatus();
  signal?.throwIfAborted();
  if (status.reason === 'profile_metadata_timeout') throw selectAiTimeout('profile_metadata');
  if (!isSelectAiAvailableStatus(status)) {
    const error = new Error('Oracle Select AI is unavailable. Check the OCI GenAI profile and database connection.');
    error.statusCode = 503;
    error.runtime = 'unavailable';
    error.profile = status.profileName || null;
    throw error;
  }

  return withAppConnection(async (connection, config) => {
    const timings = {};
    const runPhase = async (phase, callback) => {
      signal?.throwIfAborted();
      const start = performance.now();
      const value = await timedPhase(phase, callback);
      timings[phase] = Math.round(performance.now() - start);
      return value;
    };
    const engineeringQuestion = [
      'This is the Asterion Racing engineering database. PRODUCTS are engineering components and ORDERS are procurement orders.',
      'AIEL_SIMS contains the fuel-pump design simulations. PEAK_PCT is percent of the operating limit and ADDED_KG is added mass in kilograms.',
      'AIEL_PUMP_SOURCE contains transformed observations. For case ASTERION-R1, car 01, subtract LIMIT_C from PUMP_TEMP_C on the requested lap.',
      question,
    ].join('\n');
    if (mode === 'chat') {
      const answer = await runPhase('chat', () => generateWithDbmsCloudAi(connection, {
        prompt: engineeringQuestion + '\nExplain concisely. Chat does not execute queries. Do not claim to have observed actual measurements.',
        profileName: config.profileName,
        action: 'chat',
      }));
      return {
        answer, timings,
        sql: null,
        profile: config.profileName,
        model: status.model || config.model,
        runtime: 'select_ai',
        runtimeLabel: 'Oracle Select AI',
        provider: 'OCI GenAI',
      };
    }

    if (reviewed && reviewed.profile !== config.profileName) {
      const error = new Error('The active profile has changed. Generate a fresh query before running it.');
      error.isUserQueryError = true;
      throw error;
    }
    const generatedSql = reviewed ? reviewed.sql : await runPhase('sql_generation', () => generateWithDbmsCloudAi(connection, {
      prompt: engineeringQuestion + '\nReturn exactly one read-only Oracle SELECT or WITH query for the question. Output only SQL, without comments, explanations, code fences or statement terminators.',
      profileName: config.profileName,
      action: 'showsql',
    }));
    const validation = validateGeneratedSql(generatedSql, config.user);
    if (!validation.ok) {
      const error = new Error(validation.reason);
      error.isUserQueryError = true;
      error.sql = sanitizeGeneratedSql(generatedSql);
      error.profile = config.profileName;
      error.model = status.model || config.model;
      throw error;
    }

    if (mode === 'showsql') {
      return {
        sql: validation.sql, timings,
        profile: config.profileName,
        model: status.model || config.model,
        runtime: 'select_ai',
        runtimeLabel: 'Oracle Select AI',
        provider: 'OCI GenAI',
      };
    }

    if (mode === 'runsql') {
      const result = await runPhase('sql_execution', () => executeGeneratedSql(connection, validation.sql, {
        maxRows,
        schemaName: config.user,
      }));
      return {
        ...result, timings,
        profile: config.profileName,
        model: status.model || config.model,
        runtime: 'select_ai',
        runtimeLabel: 'Oracle Select AI',
        provider: 'OCI GenAI',
      };
    }

    const answer = await runPhase('narration', () => generateWithDbmsCloudAi(connection, {
      prompt: engineeringQuestion,
      profileName: config.profileName,
      action: 'narrate',
    }));
    return {
      answer,
      timings, sql: showSql ? validation.sql : null,
      profile: config.profileName,
      model: status.model || config.model,
      runtime: 'select_ai',
      runtimeLabel: 'Oracle Select AI',
      provider: 'OCI GenAI',
    };
  }, signal, QUESTION_CALL_TIMEOUT_MS);
}

module.exports = {
  fetchRuntimeStatus,
  getAvailableProfiles,
  runSelectAiQuestion,
  selectAiTimeout,
  validateGeneratedSql,
};
