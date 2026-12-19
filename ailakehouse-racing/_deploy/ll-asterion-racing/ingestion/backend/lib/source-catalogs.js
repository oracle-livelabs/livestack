const { query } = require('../config/db');

const oracleCatalog = {
  catalog: 'ASTERION_SUPPLIER_CAT', link: 'ASTERION_SUPPLIER_LINK',
  credential: 'ASTERION_SUPPLIER_CAT_CRED',
};
const glueCatalog = 'ASTERION_GLUE_CAT';

const gatewayTypes = { postgres: 'postgres', mysql: 'mysql_community', mongodb: 'mongodb' };

async function mountGateway(db, source) {
  const dbType = gatewayTypes[source];
  if (!dbType || !Object.hasOwn(gatewayTypes, source)) throw new Error('Unsupported federation source.');
  const settings = {
    postgres: ['POSTGRES_SOURCE_DB', 'sportswear', 'POSTGRES_CATALOG_PORT', 5432],
    mysql: ['LOYALTY_MYSQL_DATABASE', 'loyalty', 'LOYALTY_MYSQL_CATALOG_PORT', 3306],
    mongodb: ['MONGODB_CATALOG_DATABASE', 'catalog', 'MONGODB_CATALOG_LINK_PORT', 27017],
  };
  const [databaseKey, defaultDatabase, portKey, defaultPort] = settings[source];
  const host = process.env.SOURCE_PUBLIC_HOST || process.env.PUBLIC_HOST;
  const service = process.env[databaseKey] || defaultDatabase;
  const username = 'PG';
  const password = process.env.DBPASSWORD;
  const port = Number(process.env[portKey] || defaultPort);
  if (!host || !password || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw Object.assign(new Error('Configure an ADB-reachable endpoint and reader credentials.'), { status: 503 });
  }
  const privateTarget = process.env.ASTERION_FEDERATION_PRIVATE === 'true';
  const catalog = 'ASTERION_' + source.toUpperCase() + '_CAT';
  const table = { postgres: 'test_sessions', mysql: 'kit_stock', mongodb: 'inspection_reports' }[source];
  await db.execute(`DECLARE n NUMBER;
    BEGIN
      SELECT COUNT(*) INTO n FROM user_credentials WHERE credential_name = :credential;
      IF n = 0 THEN DBMS_CLOUD.CREATE_CREDENTIAL(:credential, :username, :password); END IF;
      SELECT COUNT(*) INTO n FROM user_db_links WHERE db_link = :link;
      IF n = 0 THEN
        DBMS_CLOUD_ADMIN.CREATE_DATABASE_LINK(db_link_name => :link, hostname => :host, port => :port,
          service_name => :service, credential_name => :credential,
          gateway_params => JSON_OBJECT('db_type' VALUE :dbType), ssl_server_cert_dn => NULL,
          private_target => :privateMode = 1);
      END IF;
      SELECT COUNT(*) INTO n FROM user_mounted_catalogs WHERE catalog_name = :catalog;
      IF n = 0 THEN DBMS_CATALOG.MOUNT_DB_LINK(catalog_name => :catalog, db_link => :link, enabled => TRUE); END IF;
    END;`, { catalog, credential: catalog + '_CRED', link: catalog + '_LINK', username, password, host, port, service, dbType, privateMode: privateTarget ? 1 : 0 });
  await db.execute(`SELECT COUNT(*) FROM "${table}"@${catalog}_LINK`);
  return mounted(db);
}

async function mounted(db) {
  return query(db, `
    SELECT catalog_name FROM all_mounted_catalogs
    WHERE catalog_name LIKE 'ASTERION%' ORDER BY catalog_name
  `);
}

async function mountSupplier(db) {
  const { catalog, link, credential } = oracleCatalog;
  const host = process.env.CATALOG_SOURCE_HOST || process.env.SOURCE_PUBLIC_HOST;
  const service = process.env.CATALOG_SOURCE_SERVICE || 'FREEPDB1';
  const username = process.env.CATALOG_SOURCE_USER || process.env.NETSUITE_DB_USER;
  const password = process.env.CATALOG_SOURCE_PASSWORD || process.env.NETSUITE_DB_PASSWORD;
  const port = Number(process.env.CATALOG_SOURCE_PORT || process.env.NETSUITE_DB_HOST_PORT || 1522);
  if (!host || !service || !username || !password || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw Object.assign(new Error('Configure the approved supplier catalog source connection first.'), { status: 503 });
  }
  const properties = await mounted(db);
  if (properties.some(row => row.catalog_name === catalog)) return properties;
  await db.execute(`
    DECLARE
      found NUMBER;
    BEGIN
      SELECT COUNT(*) INTO found FROM user_credentials WHERE credential_name = :credential;
      IF found = 0 THEN
        DBMS_CLOUD.CREATE_CREDENTIAL(:credential, :username, :password);
      END IF;
      SELECT COUNT(*) INTO found FROM user_db_links WHERE db_link = :link;
      IF found = 0 THEN
        DBMS_CLOUD_ADMIN.CREATE_DATABASE_LINK(
          db_link_name => :link, hostname => :host, port => :port, service_name => :service,
          credential_name => :credential, directory_name => NULL, ssl_server_cert_dn => NULL
        );
      END IF;
      DBMS_CATALOG.MOUNT_DB_LINK(catalog_name => :catalog, db_link => :link, enabled => TRUE);
    END;`, { catalog, link, credential, host, service, username, password, port }, { autoCommit: true });
  return mounted(db);
}

async function mountGlue(db) {
  const region = process.env.CATALOG_GLUE_REGION;
  const credential = process.env.CATALOG_GLUE_CREDENTIAL;
  if (!region || !credential || !/^[a-z0-9-]{3,40}$/.test(region) || !/^[A-Z0-9_]{1,128}$/i.test(credential)) {
    throw Object.assign(new Error('Configure the approved AWS Glue region and ADB credential name first.'), { status: 503 });
  }
  const properties = await mounted(db);
  if (properties.some(row => row.catalog_name === glueCatalog)) return properties;
  await db.execute(`
    BEGIN
      DBMS_CATALOG.MOUNT_DATA_CATALOG(
        catalog_name => :catalog, data_catalog_type => 'AWS_GLUE', data_catalog_region => :region,
        data_catalog_credential => :credential, data_storage_credential => :credential, enabled => TRUE
      );
    END;`, { catalog: glueCatalog, region, credential }, { autoCommit: true });
  return mounted(db);
}

module.exports = { mounted, mountSupplier, mountGlue, mountGateway, gatewayTypes };
