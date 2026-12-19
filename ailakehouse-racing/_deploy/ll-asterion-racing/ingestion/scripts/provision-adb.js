const { oracle } = require('../backend/config/db');

const user = (process.env.ORACLE_USER || 'PG').toUpperCase();
const password = process.env.ORACLE_PASSWORD;
const adminPassword = process.env.ADB_ADMIN_PASSWORD;
const connectString = process.env.ORACLE_CONNECTION_STRING;
const walletLocation = process.env.ORACLE_WALLET_LOCATION;

async function main() {
  if (!/^[A-Z][A-Z0-9_]{0,29}$/.test(user) || ['ADMIN', 'SYS', 'SYSTEM'].includes(user)
    || !password || /["\u0000-\u0020]/.test(password) || !adminPassword || !connectString) {
    throw new Error('Use a dedicated Oracle schema with valid application and admin connection settings.');
  }
  const options = { user: 'ADMIN', password: adminPassword, connectString };
  if (walletLocation) Object.assign(options, {
    configDir: walletLocation, walletLocation, walletPassword: process.env.ORACLE_WALLET_PASSWORD,
  });
  const db = await oracle.getConnection(options);
  try {
    if (process.argv.includes('--cdc-target')) {
      const ggPassword = process.env.GOLDENGATE_TARGET_PASSWORD;
      if (!/^[a-zA-Z0-9]{12,30}$/.test(ggPassword || '')) {
        throw new Error('The reservation GoldenGate apply password is missing or invalid.');
      }
      await db.execute(`ALTER USER GGADMIN IDENTIFIED BY "${ggPassword}" ACCOUNT UNLOCK`);
      await db.execute(`GRANT SELECT, INSERT, UPDATE, DELETE ON "${user}".BRONZE_SUPPLIER_CDC TO GGADMIN`);
      return;
    }
    const { rows } = await db.execute('SELECT username FROM dba_users WHERE username = :user_name', { user_name: user });
    if (!rows.length) await db.execute(`CREATE USER "${user}" IDENTIFIED BY "${password}" QUOTA UNLIMITED ON DATA`);
    const grants = [
      'CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE PROCEDURE, CREATE MINING MODEL, CREATE PROPERTY GRAPH',
      'EXECUTE ON DBMS_VECTOR', 'EXECUTE ON DBMS_CLOUD', 'READ, WRITE ON DIRECTORY DATA_PUMP_DIR',
    ];
    if (process.env.ENABLE_DATABASE_GOVERNANCE === 'true') grants.push('EXECUTE ON DBMS_RLS');
    if (process.env.ASTERION_GRANT_SELECT_AI === 'true') {
      grants.push('EXECUTE ON DBMS_CLOUD_AI', 'EXECUTE ON DBMS_CLOUD_AI_AGENT');
    }
    if (process.env.ASTERION_GRANT_FEDERATION === 'true') {
      if (process.env.ASTERION_FEDERATION_PRIVATE === 'true') {
        await db.execute("ALTER DATABASE PROPERTY SET ROUTE_OUTBOUND_CONNECTIONS = 'PRIVATE_ENDPOINT'");
      }
      grants.push('CREATE DATABASE LINK');
      grants.push('EXECUTE ON DBMS_CLOUD_ADMIN');
    }
    const nativeCatalog = process.env.ASTERION_ENABLE_NATIVE_CATALOG === 'true' ||
      Boolean(process.env.ASTERION_CATALOG_REGISTRATION_WAREHOUSE);
    if (process.env.ASTERION_GRANT_FEDERATION === 'true' || nativeCatalog) {
      grants.push('EXECUTE ON DBMS_CATALOG');
    }
    if (process.env.ASTERION_GRANT_OML === 'true') grants.push('EXECUTE ON DBMS_DATA_MINING');
    for (const grant of grants) await db.execute(`GRANT ${grant} TO "${user}"`);
    if (process.env.ASTERION_ENABLE_NATIVE_TOOLS === 'true') {
      await db.execute(`GRANT DWROLE, OML_DEVELOPER TO "${user}"`);
      await db.execute(`BEGIN ORDS_ADMIN.ENABLE_SCHEMA(
        p_enabled => TRUE, p_schema => :schema, p_url_mapping_type => 'BASE_PATH',
        p_url_mapping_pattern => :mapping, p_auto_rest_auth => TRUE); END;`,
      { schema: user, mapping: user.toLowerCase() });
      await db.commit();
    }
    const warehouse = process.env.ASTERION_CATALOG_REGISTRATION_WAREHOUSE;
    if (nativeCatalog) {
      await db.execute(`GRANT AICAT_USER TO "${user}"`);
      for (const endpoint of [process.env.AI_DATA_CATALOG_URL,
        process.env.ASTERION_CATALOG_REGISTRATION_ENDPOINT]) {
        const { hostname } = new URL(endpoint);
        await db.execute(`DECLARE
          PROCEDURE grant_ace(priv VARCHAR2, port NUMBER) IS
          BEGIN
            DBMS_NETWORK_ACL_ADMIN.APPEND_HOST_ACE(
              host => :host, lower_port => port, upper_port => port,
              ace => xs$ace_type(privilege_list => xs$name_list(priv),
                principal_name => :principal, principal_type => xs_acl.ptype_db));
          EXCEPTION WHEN OTHERS THEN
            IF SQLCODE NOT IN (-24243, -24244) THEN RAISE; END IF;
          END;
          BEGIN
            grant_ace('http', 443); grant_ace('http_proxy', 443);
            grant_ace('connect', 443); grant_ace('resolve', NULL);
          END;`, { host: hostname, principal: user });
      }

    }
    if (warehouse && !['0', 'false', 'no', 'off'].includes(
      (process.env.ASTERION_REGISTER_CATALOG_STORAGE || '').toLowerCase())) {
      await db.execute(`BEGIN
        ORACLE_AI_DATA_CATALOG.REGISTER_STORAGE_OCI(
          p_warehouse => :warehouse, p_endpoint => :endpoint, p_region => :region,
          p_access_key => :access_key, p_secret_key => :secret_key);
      END;`, {
        warehouse,
        endpoint: process.env.ASTERION_CATALOG_REGISTRATION_ENDPOINT,
        region: process.env.ASTERION_CATALOG_REGISTRATION_REGION,
        access_key: process.env.ASTERION_CATALOG_REGISTRATION_ACCESS_KEY,
        secret_key: process.env.ASTERION_CATALOG_REGISTRATION_SECRET_KEY,
      });
    }
    console.log('Asterion application schema is ready.');
  } finally {
    await db.close();
  }
}

main().catch(error => {
  console.error('ADB schema setup failed:', error.code || error.name);
  process.exitCode = 1;
});
