const oracle = require('oracledb');
const { currentPersona } = require('../lib/session-persona');

oracle.outFormat = oracle.OUT_FORMAT_OBJECT;

async function initialize() {
  const credentials = {
    user: process.env.ORACLE_USER || 'PG',
    password: process.env.ORACLE_PASSWORD,
    connectString: process.env.ORACLE_CONNECTION_STRING,
  };
  if (!credentials.password || !credentials.connectString) {
    throw new Error('Set ORACLE_PASSWORD and ORACLE_CONNECTION_STRING');
  }
  if (process.env.ORACLE_WALLET_LOCATION) {
    credentials.configDir = process.env.ORACLE_WALLET_LOCATION;
    credentials.walletLocation = process.env.ORACLE_WALLET_LOCATION;
    credentials.walletPassword = process.env.ORACLE_WALLET_PASSWORD;
  }
  return oracle.createPool({
    ...credentials,
    poolMin: Number(process.env.ORACLE_POOL_MIN || 2),
    poolMax: Number(process.env.ORACLE_POOL_MAX || 10),
    poolIncrement: Number(process.env.ORACLE_POOL_INCREMENT || 1),
    queueTimeout: 5000,
  });
}

async function withConnection(work) {
  let connection;
  try {
    connection = await oracle.getConnection();
  } catch (cause) {
    throw Object.assign(new Error('The Oracle connection is unavailable. Try again when the database is reachable.', { cause }), { status: 503 });
  }
  connection.callTimeout = 15000;
  const persona = currentPersona();
  try {
    if (persona) {
      await connection.execute('BEGIN DBMS_SESSION.SET_IDENTIFIER(:persona); END;', { persona });
    }
    return await work(connection);
  } finally {
    try {
      if (persona) await connection.execute('BEGIN DBMS_SESSION.CLEAR_IDENTIFIER; END;');
    } catch (error) {
      await connection.close({ drop: true });
      throw error;
    }
    if (connection) await connection.close();
  }
}

async function query(connection, sql, binds = {}) {
  return (await connection.execute(sql, binds)).rows.map(row =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toLowerCase(), value]))
  );
}

module.exports = { oracle, initialize, withConnection, query };
