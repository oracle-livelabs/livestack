#!/bin/bash

set -euo pipefail

INGESTION_DIR="${INGESTION_DIR:-/home/opc/ingestion}"
ENV_FILE="${ENV_FILE:-${INGESTION_DIR}/.env}"
WALLET_DIR="${WALLET_DIR:-${INGESTION_DIR}/wallet}"
MARKER_FILE="${ADB_LOAD_MARKER_FILE:-${INGESTION_DIR}/.adb_load_done}"
LOG_DIR="${INGESTION_DIR}/logs"
LOG_FILE="${LOG_DIR}/adb-load.log"
ONNX_MODEL_URL="${ONNX_MODEL_URL:-https://objectstorage.us-ashburn-1.oraclecloud.com/p/4Au3jJ-t8Wtw3LWyYsDMqQk2FdlXDvXCb1MYRS0J6P4QS-GCrv2YNOolWdtFMLZq/n/c4u04/b/livelabsfiles/o/all_MiniLM_L12_v2.onnx}"
ONNX_MODEL_FILENAME="${ONNX_MODEL_FILENAME:-all_MiniLM_L12_v2.onnx}"
WORK_DIR=""

mkdir -p "${LOG_DIR}"
touch "${LOG_FILE}"
chmod 700 "${LOG_DIR}"
chmod 600 "${LOG_FILE}"
exec >> "${LOG_FILE}" 2>&1

log() {
  printf '[adb-load] %s\n' "$*"
}

is_enabled() {
  local value="${1:-}"
  case "${value,,}" in
    0|false|no|off) return 1 ;;
    *) return 0 ;;
  esac
}

sql_password() {
  printf '%s' "$1" | sed 's/"/""/g'
}

sql_literal() {
  printf '%s' "$1" | sed "s/'/''/g"
}

q_literal() {
  local value="$1"
  if [[ "${value}" == *"~"* ]]; then
    printf "q'!%s!'" "${value}"
  else
    printf "q'~%s~'" "${value}"
  fi
}

cleanup() {
  if [[ -n "${WORK_DIR}" && -d "${WORK_DIR}" ]]; then
    rm -rf "${WORK_DIR}"
  fi
}
trap cleanup EXIT

if [[ -f "${MARKER_FILE}" ]]; then
  log "ADB load marker exists; skipping."
  exit 0
fi

if [[ ! -f "${ENV_FILE}" ]]; then
  log "No ingestion .env found at ${ENV_FILE}; ADB load cannot start."
  exit 1
fi

set +u
set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a
set -u

if [[ ! -f "${WALLET_DIR}/tnsnames.ora" ]]; then
  log "ADB wallet is not available at ${WALLET_DIR}; skipping ADB load."
  exit 0
fi

if [[ -z "${DBPASSWORD:-}" ]]; then
  log "DBPASSWORD is not set; skipping ADB load."
  exit 0
fi

if [[ -z "${DBCONNECTION:-}" && -z "${SERVICE_NAME:-}" ]]; then
  log "No ADB connection string or service name is configured; ADB load cannot start."
  exit 1
fi

if ! command -v sql >/dev/null 2>&1; then
  log "SQLcl command 'sql' is not installed; ADB load cannot start."
  exit 1
fi

WORK_DIR="$(mktemp -d /tmp/peakgear-adb-load.XXXXXX)"
chmod 700 "${WORK_DIR}"
SQLCL_WALLET_DIR="${WORK_DIR}/wallet"
mkdir -p "${SQLCL_WALLET_DIR}"
cp -R "${WALLET_DIR}/." "${SQLCL_WALLET_DIR}/"

if [[ -f "${SQLCL_WALLET_DIR}/ojdbc.properties" ]]; then
  escaped_wallet_dir="$(printf '%s' "${SQLCL_WALLET_DIR}" | sed 's/[\/&]/\\&/g')"
  sed -i "s#/wallet#${escaped_wallet_dir}#g" "${SQLCL_WALLET_DIR}/ojdbc.properties"
fi

export TNS_ADMIN="${SQLCL_WALLET_DIR}"

run_sql() {
  local script_file="$1"
  local output_file="${WORK_DIR}/$(basename "${script_file}").out"

  if ! sql -L /nolog @"${script_file}" > "${output_file}" 2>&1; then
    cat "${output_file}"
    log "SQLcl exited with a non-zero status while running ${script_file}."
    return 1
  fi

  cat "${output_file}"

  if grep -Eiq 'Connection[[:space:]]+[Ff]ailed|Error report -[[:space:]]*Connection failed|SP2-0640:[[:space:]]*Not connected' "${output_file}"; then
    log "SQLcl could not establish a database connection while running ${script_file}."
    return 1
  fi
}

APP_SCHEMA="PG"
APP_PASSWORD="${ADB_STREAM_SCHEMA_PASSWORD:-${DBPASSWORD}}"
CONNECT_PASSWORD="$(sql_password "${DBPASSWORD}")"
SCHEMA_PASSWORD="$(sql_password "${APP_PASSWORD}")"
CONNECT_TARGET="${SERVICE_NAME:-}"

if [[ -n "${CONNECT_TARGET}" ]] && ! grep -Eiq "^[[:space:]]*${CONNECT_TARGET}[[:space:]]*=" "${SQLCL_WALLET_DIR}/tnsnames.ora"; then
  CONNECT_TARGET=""
fi

if [[ -z "${CONNECT_TARGET}" ]]; then
  CONNECT_TARGET="$(awk 'tolower($0) ~ /^[[:space:]]*[a-z0-9_]+_high[[:space:]]*=/ {
    gsub(/[[:space:]=]/, "", $1);
    print $1;
    exit;
  }' "${SQLCL_WALLET_DIR}/tnsnames.ora")"
fi

if [[ -z "${CONNECT_TARGET}" ]]; then
  CONNECT_TARGET="${DBCONNECTION}"
fi

if [[ -z "${CONNECT_TARGET}" ]]; then
  log "Could not resolve an ADB SQLcl connect target; ADB load cannot start."
  exit 1
fi

log "Starting one-time ADB SQLcl bootstrap for schema ${APP_SCHEMA}."
log "Using wallet directory ${WALLET_DIR}."
log "Using SQLcl wallet copy ${SQLCL_WALLET_DIR}."
cat > "${WORK_DIR}/admin.sql" <<SQL
SET ECHO OFF
SET DEFINE OFF
SET SERVEROUTPUT ON
WHENEVER SQLERROR EXIT SQL.SQLCODE
CONNECT ADMIN/"${CONNECT_PASSWORD}"@"${CONNECT_TARGET}"
DECLARE
  n NUMBER;
BEGIN
  SELECT COUNT(*) INTO n FROM dba_users WHERE username = 'PG';
  IF n = 0 THEN
    EXECUTE IMMEDIATE 'CREATE USER PG IDENTIFIED BY "${SCHEMA_PASSWORD}" QUOTA UNLIMITED ON DATA';
  END IF;
END;
/
GRANT CREATE SESSION, CREATE TABLE, CREATE VIEW, CREATE PROCEDURE, CREATE MINING MODEL,
  CREATE PROPERTY GRAPH, CREATE DATABASE LINK, DWROLE, OML_DEVELOPER TO PG;
GRANT EXECUTE ON DBMS_VECTOR TO PG;
GRANT EXECUTE ON DBMS_CLOUD TO PG;
GRANT EXECUTE ON DBMS_CLOUD_AI TO PG;
GRANT EXECUTE ON DBMS_CLOUD_AI_AGENT TO PG;
GRANT EXECUTE ON DBMS_CLOUD_ADMIN TO PG;
GRANT EXECUTE ON DBMS_CATALOG TO PG;
GRANT EXECUTE ON DBMS_RLS TO PG;
GRANT READ, WRITE ON DIRECTORY DATA_PUMP_DIR TO PG;
ALTER USER GGADMIN IDENTIFIED BY "${CONNECT_PASSWORD}" ACCOUNT UNLOCK;
BEGIN
  ORDS_ADMIN.ENABLE_SCHEMA(p_enabled => TRUE, p_schema => 'PG', p_url_mapping_type => 'BASE_PATH',
    p_url_mapping_pattern => 'pg', p_auto_rest_auth => TRUE);
END;
/
EXIT
SQL
run_sql "${WORK_DIR}/admin.sql"

# Stage and load MiniLM in the stock SQLcl phase before the Thin client indexes documents.
cat > "${WORK_DIR}/model.sql" <<SQL
SET ECHO OFF
SET DEFINE OFF
WHENEVER SQLERROR EXIT SQL.SQLCODE
CONNECT PG/"${SCHEMA_PASSWORD}"@"${CONNECT_TARGET}"
VARIABLE model_url VARCHAR2(4000)
BEGIN :model_url := '$(sql_literal "$ONNX_MODEL_URL")'; END;
/
@"${INGESTION_DIR}/db/schema/02_models.sql"
EXIT
SQL
run_sql "${WORK_DIR}/model.sql"

# The racing JSON loader uses the same captured Node image and app dependency
# volume as the stock Compose application. Bootstrap does not install packages.
export ORACLE_USER=PG ORACLE_PASSWORD="$APP_PASSWORD" ORACLE_CONNECTION_STRING="$CONNECT_TARGET"
export ORACLE_WALLET_LOCATION=/wallet ORACLE_WALLET_PASSWORD="${ADB_WALLET_PASSWORD:-$DBPASSWORD}"
export ENABLE_DATABASE_GOVERNANCE=true ONNX_MODEL_URL
node_env=()
for key in ORACLE_USER ORACLE_PASSWORD ORACLE_CONNECTION_STRING ORACLE_WALLET_LOCATION ORACLE_WALLET_PASSWORD \
  ENABLE_DATABASE_GOVERNANCE ONNX_MODEL_URL OCI_AI_PROFILE_NAME OCI_GENAI_CREDENTIAL_NAME OCI_GENAI_MODEL \
  OCI_GENAI_EMBEDDING_MODEL OCI_PRIVATE_KEY OCI_USER_OCID OCI_TENANCY_OCID OCI_FINGERPRINT \
  AI_ENDPOINT_REGION OCI_COMPARTMENT_ID; do
  [[ -n "${!key:-}" ]] && node_env+=(--env "$key")
done
run_racing() {
  podman run --rm --pull=never --userns=keep-id \
    -v "${INGESTION_DIR}:/workspace/app:ro,z" -v "${WALLET_DIR}:/wallet:ro,z" \
    -v ingestion_app-node-modules:/workspace/app/node_modules \
    -w /workspace/app "${node_env[@]}" docker.io/node:26-bookworm node "$@"
}
run_racing scripts/load.js --schema --models
cat > "${WORK_DIR}/cdc-target.sql" <<SQL
SET ECHO OFF
SET DEFINE OFF
WHENEVER SQLERROR EXIT SQL.SQLCODE
CONNECT ADMIN/"${CONNECT_PASSWORD}"@"${CONNECT_TARGET}"
GRANT SELECT, INSERT, UPDATE, DELETE ON PG.BRONZE_SUPPLIER_CDC TO GGADMIN;
EXIT
SQL
run_sql "${WORK_DIR}/cdc-target.sql"
if is_enabled "${PG_AI_PROFILE_AUTO_SETUP:-true}"; then
  run_racing scripts/setup-ai.js
fi
{
  echo "loaded_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "schema=PG"
  echo "connect_target=${CONNECT_TARGET}"
} > "${MARKER_FILE}"
chmod 600 "${MARKER_FILE}"
log "ADB racing bootstrap completed successfully."
