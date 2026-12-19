const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const Zip = require('adm-zip');

const base = new URL(process.env.GOLDENGATE_BASE_URL || 'https://goldengate-cdc:8443');
const prefix = process.env.GOLDENGATE_STUDIO_API_BASE || '/01012025/v2';
const pipelineName = process.env.GOLDENGATE_STUDIO_PIPELINE_NAME || 'PeakGear_NetSuite_Customers_CDC';
const sourceSchema = process.env.NETSUITE_DB_USER;
const targetSchema = process.env.GOLDENGATE_TARGET_SCHEMA || process.env.ORACLE_USER || 'PG';

function request(endpoint, { body, token, method = body ? 'POST' : 'GET',
  url = new URL(prefix + endpoint, base), headers = {}, contentType = 'application/json' } = {}) {
  const data = Buffer.isBuffer(body) ? body : body && JSON.stringify(body);
  headers = { Accept: 'application/json', ...headers };
  if (data) Object.assign(headers, { 'Content-Type': contentType, 'Content-Length': Buffer.byteLength(data) });
  if (token) headers.Authorization = 'Bearer ' + token;

  return new Promise((resolve, reject) => {
    const transport = url.protocol === 'https:' ? https : http;
    const call = transport.request(url, {
      headers, method, timeout: 120000,
      rejectUnauthorized: url.hostname !== 'goldengate-cdc',
    }, response => {
      let text = '';
      response.setEncoding('utf8');
      response.on('data', chunk => { text += chunk; });
      response.on('error', reject);
      response.on('end', () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          reject(Object.assign(new Error(`GoldenGate ${endpoint} returned HTTP ${response.statusCode}`),
            { statusCode: response.statusCode }));
          return;
        }
        try { resolve(text ? JSON.parse(text) : {}); }
        catch { reject(new Error('GoldenGate Studio returned an invalid JSON response.')); }
      });
    });
    call.on('timeout', () => call.destroy(new Error('GoldenGate Studio request timed out.')));
    call.on('error', reject);
    call.end(data);
  });
}

function connectionId(items, name) {
  const connection = items.find(item => item.name === name);
  if (!connection) throw new Error(`Create the ${name} connection in GoldenGate Studio first.`);
  return connection.id || connection.connectionId;
}

async function ensureConnections(token, password) {
  const sourceName = process.env.GOLDENGATE_STUDIO_SOURCE_CONNECTION || process.env.GOLDENGATE_SOURCE_CONNECTION || 'PeakGear_NetSuite_Source';
  const targetName = process.env.GOLDENGATE_STUDIO_TARGET_CONNECTION || process.env.GOLDENGATE_TARGET_CONNECTION || 'PeakGear_ADB_Target';
  const runtimeName = process.env.GOLDENGATE_STUDIO_DEPLOYMENT_CONNECTION || process.env.GOLDENGATE_RUNTIME_CONNECTION || 'PeakGear_GoldenGate_Runtime';
  const runtime = new URL(process.env.GOLDENGATE_RUNTIME_BASE_URL || 'http://goldengate-runtime:8080');
  const deployment = process.env.GOLDENGATE_DEPLOYMENT || 'PeakGearCDC';
  const administrator = process.env.GOLDENGATE_ADMIN_USER || 'studioadmin';
  const sourceUser = process.env.GOLDENGATE_SOURCE_USER || sourceSchema;
  const sourcePassword = process.env.GOLDENGATE_SOURCE_PASSWORD || process.env.NETSUITE_DB_PASSWORD;
  const sourceConnect = process.env.GOLDENGATE_SOURCE_CONNECT_STRING || process.env.NETSUITE_DB_CONNECT_STRING;
  const targetUser = process.env.GOLDENGATE_TARGET_USER || 'GGADMIN';
  const targetPassword = process.env.GOLDENGATE_TARGET_PASSWORD || process.env.ORACLE_PASSWORD;
  const targetService = process.env.ADB_SERVICE_NAME || process.env.ORACLE_CONNECTION_STRING;
  const { items = [] } = await request('/connections', { token });

  async function create(name, connector, role, properties) {
    await request('/connections', { token, body: { name, connector, role, properties } });
  }

  if (!items.some(item => item.name === sourceName)) {
    const source = sourceConnect?.match(/^(?:\/\/)?([a-z0-9.-]+):(\d+)\/([a-z0-9._-]+)$/i);
    if (!source || !sourcePassword || process.env.CDC_SOURCE_WALLET_LOCATION) {
      throw new Error('Supply an authorized host:port/service CDC source or an existing Studio source connection for mTLS.');
    }
    await create(sourceName, 'DATABASE', 'SOURCE', {
      databaseType: 'ORACLE', connectionType: 'BASIC', hostName: source[1], port: source[2],
      service: source[3], userName: sourceUser, password: sourcePassword,
    });
  }
  if (!items.some(item => item.name === runtimeName)) {
    await create(runtimeName, 'GOLDENGATE', 'BOTH', {
      hostName: runtime.hostname, port: runtime.port || '8080', userName: administrator,
      password, deployment, useReverseProxy: 'false',
    });
  }
  if (!items.some(item => item.name === targetName)) {
    const wallet = process.env.ORACLE_WALLET_LOCATION;
    const studioWallet = path.join(wallet, 'goldengate-studio-wallet.zip');
    let walletBytes;
    if (fs.existsSync(studioWallet)) {
      walletBytes = fs.readFileSync(studioWallet);
    } else {
      const archive = new Zip();
      for (const name of ['cwallet.sso', 'ewallet.p12', 'tnsnames.ora', 'sqlnet.ora',
        'keystore.jks', 'truststore.jks']) {
        const file = path.join(wallet, name);
        if (fs.existsSync(file)) archive.addLocalFile(file);
      }
      archive.addFile('ojdbc.properties', Buffer.from(
        'oracle.net.wallet_location=(SOURCE=(METHOD=FILE)(METHOD_DATA=(DIRECTORY=${TNS_ADMIN})))\n'));
      walletBytes = archive.toBuffer();
    }
    const boundary = 'asterion-' + randomUUID();
    const upload = await request('/connections/actions/uploadWallet?connectionName=' + encodeURIComponent(targetName), {
      token, contentType: 'multipart/form-data; boundary=' + boundary,
      body: Buffer.concat([
        Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="asterion-wallet.zip"\r\nContent-Type: application/zip\r\n\r\n`),
        walletBytes, Buffer.from(`\r\n--${boundary}--\r\n`),
      ]),
    });
    if (!upload.location) throw new Error('GoldenGate Studio did not return the uploaded ADB wallet location.');
    await create(targetName, 'DATABASE', 'TARGET', {
      databaseType: 'ORACLE', connectionType: 'CLOUDWALLET', wallet: upload.location,
      service: targetService.toUpperCase(), userName: targetUser, password: targetPassword,
    });
  }

  async function ensureAlias(alias, user, connect, secret) {
    if (!user || !connect || !secret) throw new Error('GoldenGate credential alias inputs are incomplete.');
    const endpoint = '/credentials/OracleGoldenGate/' + encodeURIComponent(alias);
    const url = new URL(`/services/${encodeURIComponent(deployment)}/adminsrvr/v2${endpoint}`, runtime);
    const headers = { Authorization: 'Basic ' + Buffer.from(`${administrator}:${password}`).toString('base64') };
    const options = { url, headers, body: { userid: `${user}@${connect}`, password: secret } };
    try {
      await request(endpoint, { ...options, method: 'PUT' });
    } catch (error) {
      if (error.statusCode !== 404) throw error;
      await request(endpoint, { ...options, method: 'POST' });
    }
  }

  if (!process.env.CDC_SOURCE_WALLET_LOCATION) {
    await ensureAlias(process.env.GOLDENGATE_SOURCE_ALIAS || 'asterion_supplier_src',
      sourceUser, sourceConnect, sourcePassword);
  }
  await ensureAlias(process.env.GOLDENGATE_TARGET_ALIAS || 'asterion_adb',
    targetUser, targetService, targetPassword);
}

async function ignoreMissing(work) {
  try {
    return await work();
  } catch (error) {
    if (error.statusCode !== 404) throw error;
  }
}

async function resetStudio(token, password) {
  const { items: pipelines = [] } = await request('/pipelines', { token });
  const { items: jobs = [] } = await request('/jobs', { token });
  const pipeline = pipelines.find(item => item.name === pipelineName);
  for (const job of jobs) {
    if (job.name === pipelineName || (pipeline?.id && job.associatedId === pipeline.id)) {
      if (!job.id) throw new Error('The racing CDC job has no ID.');
      await ignoreMissing(() => request('/jobs/' + encodeURIComponent(job.id), { token, method: 'DELETE' }));
    }
  }
  if (pipeline) {
    if (!pipeline.id) throw new Error('The racing CDC pipeline has no ID.');
    await ignoreMissing(() => request('/pipelines/' + encodeURIComponent(pipeline.id), { token, method: 'DELETE' }));
  }
  const runtime = new URL(process.env.GOLDENGATE_RUNTIME_BASE_URL || 'http://goldengate-runtime:8080');
  const deployment = process.env.GOLDENGATE_DEPLOYMENT || 'PeakGearCDC';
  const username = process.env.GOLDENGATE_ADMIN_USER || 'studioadmin';
  const headers = { Authorization: 'Basic ' + Buffer.from(username + ':' + password).toString('base64') };
  for (const [kind, name] of [['replicats', process.env.GOLDENGATE_REPLICAT_NAME],
    ['extracts', process.env.GOLDENGATE_EXTRACT_NAME]]) {
    // Studio can assign process names. Only reset explicitly named racing processes.
    if (!name) continue;
    const endpoint = '/' + kind + '/' + encodeURIComponent(name);
    const url = new URL('/services/' + encodeURIComponent(deployment) + '/adminsrvr/v2' + endpoint, runtime);
    for (const status of ['stopped', 'STOPPED']) {
      try {
        await ignoreMissing(() => request(endpoint, { url, headers, method: 'PATCH', body: { status } }));
        break;
      } catch (error) {
        if (status === 'STOPPED') throw error;
      }
    }
    await ignoreMissing(() => request(endpoint, { url, headers, method: 'DELETE' }));
  }
}

async function main() {
  const password = process.env.GOLDENGATE_ADMIN_PASSWORD;
  if (!sourceSchema || !password) throw new Error('Set CDC_SOURCE_USER and GOLDENGATE_ADMIN_PASSWORD first.');
  const auth = await request('/auth/token', {
    body: { deploymentUsername: process.env.GOLDENGATE_STUDIO_ADMIN_USER || 'studioadmin',
      deploymentPassword: process.env.GOLDENGATE_STUDIO_ADMIN_PASSWORD || password },
  });
  const token = auth.token || auth.access_token;
  if (!token) throw new Error('GoldenGate Studio did not return an access token.');
  if (process.argv.includes('--reset-only')) return resetStudio(token, password);
  if (process.env.CUSTOMER_CDC_AUTO_SETUP !== 'false') await ensureConnections(token, password);
  let { items: pipelines = [] } = await request('/pipelines', { token });
  let pipeline = pipelines.find(item => item.name === pipelineName);
  if (!pipeline) {
    const { items } = await request('/connections', { token });
    const sourceId = connectionId(items, process.env.GOLDENGATE_STUDIO_SOURCE_CONNECTION || process.env.GOLDENGATE_SOURCE_CONNECTION || 'PeakGear_NetSuite_Source');
    const targetId = connectionId(items, process.env.GOLDENGATE_STUDIO_TARGET_CONNECTION || process.env.GOLDENGATE_TARGET_CONNECTION || 'PeakGear_ADB_Target');
    const deploymentId = connectionId(items, process.env.GOLDENGATE_STUDIO_DEPLOYMENT_CONNECTION || process.env.GOLDENGATE_RUNTIME_CONNECTION || 'PeakGear_GoldenGate_Runtime');
    const parameters = {
      mappings: [{
        source: { schema: sourceSchema.toUpperCase(), table: 'SUPPLIER_SHIPMENT_UPDATE' },
        target: { schema: targetSchema.toUpperCase(), table: 'BRONZE_SUPPLIER_CDC' },
      }],
      initialLoad: false, initialLoadType: 'DBLINK', isPrivateNetwork: false,
      initialLoadParallelDegree: '1', initialLoadJobDuraion: '1h', extractSourceTimezone: 'null',
      extractParams: [], extractAutorestartEnable: 'false', ddlError: 'KILL', includeDdl: 'false',
      tableExistsAction: 'SKIP', waitForOpenTxnsDuraion: '1h', OpenTxnsAction: 'CONTINUE',
      replicatAutorestartEnable: 'false', replicatParams: [], replicatError: 'RETRYOP',
      replicatErrorMaxRetry: '1', replicatErrorDelay: '0s', onlineMigration: false,
      sourceUserIdAlias: process.env.GOLDENGATE_SOURCE_ALIAS || 'asterion_supplier_src',
      targetUserIdAlias: process.env.GOLDENGATE_TARGET_ALIAS || 'asterion_adb',
    };
    const created = await request('/pipelines', {
      token, body: {
        name: pipelineName, description: 'Replicate supplier shipment changes into PeakGear_ADB_Target Bronze.',
        sourceId, targetId,
        steps: [{
          name: 'oracle.cloud.ggfe.orchestrator.steps.replicate.Replicate',
          recipe: 'Replicate', recipeId: 'F4D5736F-0FF2-41AF-84C9-1C3D145D8D7C',
          recipeVersion: '1.0', parameters,
          association: [sourceId, targetId].map(id => ({
            first: { id, type: 'DATABASE' }, second: { id: deploymentId, type: 'GOLDENGATE' },
          })),
          path: [{ first: sourceId, second: targetId }],
        }],
      },
    });
    ({ items: pipelines = [] } = await request('/pipelines', { token }));
    pipeline = pipelines.find(item => item.name === pipelineName) || created.response || created;
  }
  if (!pipeline.id) throw new Error('GoldenGate Studio pipeline could not be verified.');
  const { items: jobs = [] } = await request('/jobs', { token });
  if (!jobs.some(job => job.name === pipelineName)) {
    await request('/jobs', {
      token, body: { name: pipelineName, description: 'Asterion supplier shipment capture', associatedId: pipeline.id },
    });
  }
  console.log('The Asterion CDC pipeline and job are ready in GoldenGate Studio.');
}

function schedule() {
  if (process.env.CUSTOMER_CDC_AUTO_SETUP === 'false') return;
  async function attempt(number) {
    try {
      await main();
    } catch (error) {
      console.warn('Racing CDC setup attempt failed:', error.statusCode || error.name);
      if (number < 20) setTimeout(() => attempt(number + 1), 30000).unref();
    }
  }
  setTimeout(() => attempt(1), 60000).unref();
}

if (require.main === module) main().catch(error => {
  console.error(error.statusCode || error.name);
  process.exitCode = 1;
});
module.exports = { schedule };
