const { mountGateway, mountSupplier } = require('../backend/lib/source-catalogs');
const { initialize, withConnection } = require('../backend/config/db');

async function mountNative(db) {
  const uri = new URL(process.env.AI_DATA_CATALOG_URL);
  if (uri.protocol !== 'https:' || uri.pathname !== '/catalog') throw new Error('Invalid AI Data Catalog URL.');
  await db.execute(`DECLARE n NUMBER;
    BEGIN
      SELECT COUNT(*) INTO n FROM user_credentials WHERE credential_name = 'ASTERION_AICAT_TOKEN';
      IF n = 0 THEN
        DBMS_SHARE.CREATE_BEARER_TOKEN_CREDENTIAL(credential_name => 'ASTERION_AICAT_TOKEN',
          bearer_token => 'BEARER_TOKEN', token_endpoint => :token,
          client_id => :user_name, client_secret => :password, token_scope => 'PRINCIPAL_ROLE:ALL');
      END IF;
      SELECT COUNT(*) INTO n FROM user_credentials WHERE credential_name = 'ASTERION_AICAT_STORAGE';
      IF n = 0 THEN
        DBMS_CLOUD.CREATE_CREDENTIAL('ASTERION_AICAT_STORAGE', :access_key, :secret_key);
      END IF;
      SELECT COUNT(*) INTO n FROM user_mounted_catalogs WHERE catalog_name = 'ASTERION_AICAT';
      IF n = 0 THEN
        DBMS_CATALOG.MOUNT_ICEBERG(catalog_name => 'ASTERION_AICAT',
          endpoint => :endpoint, catalog_credential => 'ASTERION_AICAT_TOKEN',
          data_storage_credential => 'ASTERION_AICAT_STORAGE', catalog_type => 'ICEBERG_ORACLE');
      END IF;
    END;`, { token: uri.href + '/v1/auth/token', endpoint: uri.href + '/v1',
    user_name: process.env.ORACLE_USER, password: process.env.ORACLE_PASSWORD,
    access_key: process.env.GRAVITINO_S3_ACCESS_KEY_ID, secret_key: process.env.GRAVITINO_S3_SECRET_ACCESS_KEY });
  const result = await db.execute("SELECT catalog_name FROM user_mounted_catalogs WHERE catalog_name = 'ASTERION_AICAT'");
  if (!result.rows.length) throw new Error('The native catalog mount could not be verified.');
}

async function main() {
  const metadata = process.env.ICEBERG_ADB_METADATA_URI;
  const credential = process.env.ICEBERG_ADB_CREDENTIAL;
  const [mode, ...sources] = process.argv.slice(2);
  const designTable = (process.env.ICEBERG_ADB_EXTERNAL_TABLE || 'BRONZE_COOLING_DESIGN_ICEBERG').toUpperCase();
  if (!/^BRONZE_[A-Z0-9_]{1,121}$/.test(designTable)
    || ['BRONZE_COOLING_CHANGES_ICEBERG', 'BRONZE_FUEL_PUMP_ICEBERG'].includes(designTable)) {
    throw new Error('Invalid primary Iceberg external table name.');
  }
  const verifyOnly = mode === '--verify';
  const recreate = /^(1|true|yes|on)$/i.test(process.env.ICEBERG_ADB_EXTERNAL_TABLE_RECREATE || '');
  if (!mode && (!metadata || !credential)) throw new Error('Set ICEBERG_ADB_METADATA_URI and ICEBERG_ADB_CREDENTIAL.');
  const pool = await initialize();
  try {
    await withConnection(async db => {
      db.callTimeout = 120000;
      if (mode === '--native') return mountNative(db);
      if (mode === '--supplier') return mountSupplier(db);
      if (mode === '--federate') {
        for (const source of sources) await mountGateway(db, source);
        return;
      }
      const key = process.env.ASTERION_OBJECT_PRIVATE_KEY_B64;
      if (key && !verifyOnly) {
        await db.execute(`
          DECLARE
            existing_credential NUMBER;
          BEGIN
            SELECT COUNT(*) INTO existing_credential FROM user_credentials
            WHERE credential_name = UPPER(:credential);
            IF existing_credential = 0 THEN
              DBMS_CLOUD.CREATE_CREDENTIAL(
                credential_name => :credential, user_ocid => :user_ocid,
                tenancy_ocid => :tenancy_ocid, private_key => :private_key,
                fingerprint => :fingerprint);
            END IF;
          END;`, {
          credential,
          user_ocid: process.env.ASTERION_OBJECT_USER,
          tenancy_ocid: process.env.ASTERION_OBJECT_TENANCY,
          private_key: Buffer.from(key, 'base64').toString('utf8'),
          fingerprint: process.env.ASTERION_OBJECT_FINGERPRINT,
        });
      }
      const registrations = [
        ['BRONZE_COOLING_DESIGN_ICEBERG', metadata],
        ...(designTable === 'BRONZE_COOLING_DESIGN_ICEBERG' ? [] : [[designTable, metadata]]),
        ['BRONZE_COOLING_CHANGES_ICEBERG', process.env.ICEBERG_CHANGES_METADATA_URI],
        ['BRONZE_FUEL_PUMP_ICEBERG', process.env.ICEBERG_PUMP_METADATA_URI],
      ];
      for (const [tableName, uri] of registrations) {
        if (!verifyOnly) {
          if (!uri) throw new Error('Missing Iceberg metadata for ' + tableName);
          await db.execute(`
          DECLARE
            existing_table NUMBER;
          BEGIN
            SELECT COUNT(*) INTO existing_table FROM user_external_tables WHERE table_name = :tableName;
            IF existing_table = 1 AND :recreate = 1 THEN
              DBMS_CLOUD.DROP_EXTERNAL_TABLE(table_name => :tableName);
              existing_table := 0;
            END IF;
            IF existing_table = 0 THEN
              DBMS_CLOUD.CREATE_EXTERNAL_TABLE(
                table_name => :tableName, credential_name => :credential, file_uri_list => :uri,
                format => '{"access_protocol":{"protocol_type":"iceberg"}}'
              );
            END IF;
          END;`, { tableName, credential, uri,
              recreate: recreate && tableName === designTable ? 1 : 0 });
        }
        const { rows } = await db.execute('SELECT COUNT(*) AS SAMPLING_COUNT FROM ' + tableName);
        if (!rows[0].SAMPLING_COUNT) throw new Error('Empty Iceberg fixture: ' + tableName);
        console.log(`${tableName} is readable. Rows: ${rows[0].SAMPLING_COUNT}`);
      }
    });
  } finally {
    await pool.close();
  }
}

main().catch(error => {
  console.error('ADB Iceberg registration failed:', error.code || error.name);
  process.exitCode = 1;
});
