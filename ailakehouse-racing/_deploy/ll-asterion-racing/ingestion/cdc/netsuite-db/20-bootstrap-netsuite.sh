#!/bin/bash
set -euo pipefail

MARKER_FILE="/opt/oracle/oradata/.netsuite_bootstrap_done"
PASSWORD_MARKER_FILE="/opt/oracle/oradata/.netsuite_bootstrap_password.sha256"
BOOTSTRAP_SQL="/tmp/bootstrap_netsuite_cdc.sql"
NETSUITE_PASSWORD="${NETSUITE_DB_PASSWORD:-${DBPASSWORD:-peakgear}}"
GG_SOURCE_PASSWORD="${GOLDENGATE_SOURCE_PASSWORD:-${NETSUITE_PASSWORD}}"
NETSUITE_PASSWORD_SQL="${NETSUITE_PASSWORD//\"/\"\"}"
GG_SOURCE_PASSWORD_SQL="${GG_SOURCE_PASSWORD//\"/\"\"}"

password_fingerprint() {
  if command -v sha256sum >/dev/null 2>&1; then
    printf '%s:%s' "${NETSUITE_PASSWORD}" "${GG_SOURCE_PASSWORD}" | sha256sum | awk '{print $1}'
  else
    printf '%s:%s' "${NETSUITE_PASSWORD}" "${GG_SOURCE_PASSWORD}" | cksum | awk '{print $1}'
  fi
}

PASSWORD_FINGERPRINT="$(password_fingerprint)"

echo "Waiting for FREEPDB1 before bootstrapping NetSuite CDC source"
for attempt in $(seq 1 80); do
  if echo "SELECT 1 FROM dual;" | sqlplus -L -s "system/${ORACLE_PWD:-oracle}@localhost:1521/FREEPDB1" >/dev/null 2>&1; then
    break
  fi
  if [ "${attempt}" = "80" ]; then
    echo "FREEPDB1 did not become available for NetSuite CDC bootstrap"
    exit 1
  fi
  sleep 10
done

if [ -f "${MARKER_FILE}" ]; then
  if [ -f "${PASSWORD_MARKER_FILE}" ] && [ "$(cat "${PASSWORD_MARKER_FILE}")" = "${PASSWORD_FINGERPRINT}" ]; then
    if sqlplus -L -s "/ as sysdba" >/dev/null <<'SQL'
WHENEVER SQLERROR EXIT SQL.SQLCODE
ALTER SESSION SET CONTAINER=FREEPDB1;
DECLARE
  l_open_users NUMBER;
  l_customer_tables NUMBER;
BEGIN
  SELECT COUNT(*) INTO l_open_users
  FROM dba_users
  WHERE username IN ('NETSUITE', 'GGADMIN')
    AND account_status = 'OPEN';

  SELECT COUNT(*) INTO l_customer_tables
  FROM dba_tables
  WHERE owner = 'NETSUITE'
    AND table_name = 'SUPPLIER_SHIPMENT_UPDATE';

  IF l_open_users != 2 OR l_customer_tables != 1 THEN
    RAISE_APPLICATION_ERROR(-20000, 'NetSuite CDC bootstrap state is incomplete');
  END IF;
END;
/
EXIT
SQL
    then
      echo "NetSuite CDC source bootstrap already completed"
      exit 0
    fi
  fi

  echo "NetSuite CDC source bootstrap marker is stale; reapplying users, grants, and seed data"
fi

cat > "${BOOTSTRAP_SQL}" <<SQL
WHENEVER SQLERROR EXIT SQL.SQLCODE
SET SERVEROUTPUT ON
SET DEFINE OFF

ALTER SYSTEM SET enable_goldengate_replication=TRUE SCOPE=BOTH;
ALTER SYSTEM SET streams_pool_size=512M SCOPE=BOTH;

DECLARE
  l_min_logging VARCHAR2(8);
BEGIN
  SELECT supplemental_log_data_min INTO l_min_logging FROM v\$database;
  IF l_min_logging <> 'YES' THEN
    EXECUTE IMMEDIATE 'ALTER DATABASE ADD SUPPLEMENTAL LOG DATA';
  END IF;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'ALTER DATABASE FORCE LOGGING';
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE != -12920 THEN
      RAISE;
    END IF;
    DBMS_OUTPUT.PUT_LINE('Force logging already enabled');
END;
/

ALTER SESSION SET CONTAINER=FREEPDB1;

DECLARE
  l_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO l_count FROM dba_users WHERE username = 'NETSUITE';
  IF l_count = 0 THEN
    EXECUTE IMMEDIATE 'CREATE USER NETSUITE IDENTIFIED BY "${NETSUITE_PASSWORD_SQL}" DEFAULT TABLESPACE USERS TEMPORARY TABLESPACE TEMP QUOTA UNLIMITED ON USERS';
  ELSE
    EXECUTE IMMEDIATE 'ALTER USER NETSUITE IDENTIFIED BY "${NETSUITE_PASSWORD_SQL}" ACCOUNT UNLOCK';
  END IF;

  SELECT COUNT(*) INTO l_count FROM dba_users WHERE username = 'GGADMIN';
  IF l_count = 0 THEN
    EXECUTE IMMEDIATE 'CREATE USER GGADMIN IDENTIFIED BY "${GG_SOURCE_PASSWORD_SQL}" DEFAULT TABLESPACE USERS TEMPORARY TABLESPACE TEMP QUOTA UNLIMITED ON USERS';
  ELSE
    EXECUTE IMMEDIATE 'ALTER USER GGADMIN IDENTIFIED BY "${GG_SOURCE_PASSWORD_SQL}" ACCOUNT UNLOCK';
  END IF;
END;
/

GRANT CREATE SESSION, CREATE TABLE, CREATE SEQUENCE, CREATE TRIGGER TO NETSUITE;
GRANT UNLIMITED TABLESPACE TO NETSUITE;
GRANT CREATE SESSION, CONNECT, RESOURCE TO GGADMIN;
GRANT SELECT ANY TABLE, FLASHBACK ANY TABLE, SELECT ANY TRANSACTION, SELECT ANY DICTIONARY TO GGADMIN;
GRANT ALTER SYSTEM, ALTER USER TO GGADMIN;
GRANT SELECT_CATALOG_ROLE, OGG_CAPTURE, EXP_FULL_DATABASE, DATAPUMP_EXP_FULL_DATABASE TO GGADMIN;
GRANT LOGMINING TO GGADMIN;
GRANT UNLIMITED TABLESPACE TO GGADMIN;

BEGIN
  DBMS_GOLDENGATE_AUTH.GRANT_ADMIN_PRIVILEGE('GGADMIN');
EXCEPTION
  WHEN OTHERS THEN
    DBMS_OUTPUT.PUT_LINE('GoldenGate admin privilege grant warning: ' || SQLERRM);
END;
/

ALTER SESSION SET CURRENT_SCHEMA=NETSUITE;
-- Run as the supplier schema or from the source container with CURRENT_SCHEMA set.
DECLARE
  n NUMBER;
BEGIN
  SELECT COUNT(*) INTO n FROM all_tables
  WHERE owner = SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA')
    AND table_name = 'SUPPLIER_SHIPMENT_UPDATE';
  IF n = 0 THEN
    EXECUTE IMMEDIATE 'CREATE TABLE supplier_shipment_update (
      update_id VARCHAR2(64) PRIMARY KEY,
      supplier_id VARCHAR2(16) NOT NULL,
      projected_arrival_hour NUMBER NOT NULL,
      reason VARCHAR2(500) NOT NULL,
      changed_at TIMESTAMP NOT NULL)';
  END IF;
  SELECT COUNT(*) INTO n FROM all_log_groups
  WHERE owner = SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA')
    AND table_name = 'SUPPLIER_SHIPMENT_UPDATE' AND log_group_type = 'ALL COLUMN LOGGING';
  IF n = 0 THEN
    EXECUTE IMMEDIATE 'ALTER TABLE supplier_shipment_update ADD SUPPLEMENTAL LOG DATA (ALL) COLUMNS';
  END IF;
END;
/
MERGE INTO supplier_shipment_update t
USING (SELECT 'SHIP-196-01' AS update_id FROM dual) s ON (s.update_id = t.update_id)
WHEN NOT MATCHED THEN INSERT (update_id, supplier_id, projected_arrival_hour, reason, changed_at)
VALUES ('SHIP-196-01', '196-VELA', 105, 'Carrier rebooked after bench hold', TIMESTAMP '2025-04-12 08:00:00');
MERGE INTO supplier_shipment_update t
USING (SELECT 'SHIP-196-02' AS update_id FROM dual) s ON (s.update_id = t.update_id)
WHEN NOT MATCHED THEN INSERT (update_id, supplier_id, projected_arrival_hour, reason, changed_at)
VALUES ('SHIP-196-02', '196-VELA', 110, 'Pressure test failed; release and dispatch blocked', TIMESTAMP '2025-04-12 11:30:00');
MERGE INTO supplier_shipment_update t
USING (SELECT 'SHIP-201-01' AS update_id FROM dual) s ON (s.update_id = t.update_id)
WHEN NOT MATCHED THEN INSERT (update_id, supplier_id, projected_arrival_hour, reason, changed_at)
VALUES ('SHIP-201-01', '201-LUMEN', 95, 'Reserve staging booked', TIMESTAMP '2025-04-19 08:00:00');
MERGE INTO supplier_shipment_update t
USING (SELECT 'SHIP-201-02' AS update_id FROM dual) s ON (s.update_id = t.update_id)
WHEN NOT MATCHED THEN INSERT (update_id, supplier_id, projected_arrival_hour, reason, changed_at)
VALUES ('SHIP-201-02', '201-LUMEN', 93, 'Carrier confirmed expedited circuit slot', TIMESTAMP '2025-04-19 12:30:00');
COMMIT;
GRANT SELECT, INSERT, UPDATE, DELETE ON NETSUITE.SUPPLIER_SHIPMENT_UPDATE TO GGADMIN;

SQL

echo "Bootstrapping NETSUITE.SUPPLIER_SHIPMENT_UPDATE and GoldenGate privileges"
sqlplus -L -s "/ as sysdba" @"${BOOTSTRAP_SQL}"
touch "${MARKER_FILE}"
printf '%s\n' "${PASSWORD_FINGERPRINT}" > "${PASSWORD_MARKER_FILE}"
echo "NetSuite CDC source bootstrap completed"
