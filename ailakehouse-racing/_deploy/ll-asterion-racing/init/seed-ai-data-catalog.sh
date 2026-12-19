#!/usr/bin/env bash
# Optional post-start job. No marker is baked into the custom image: the remote
# catalog's seed fingerprint and snapshot determine whether data already exists.
set -euo pipefail
umask 077
ENV_FILE="${ENV_FILE:-/home/opc/ingestion/.env}"
INGESTION_DIR="${INGESTION_DIR:-/home/opc/ingestion}"
WALLET_DIR="${WALLET_DIR:-${INGESTION_DIR}/wallet}"
log() { printf '[aicat-bronze] %s\n' "$*"; }
[[ -r "${ENV_FILE}" ]] || { log 'Environment unavailable; retry required.'; exit 1; }
set +u
set -a
source "${ENV_FILE}"
set +a
set -u
case "${AI_DATA_CATALOG_ENABLED:-false}" in
  true|TRUE|1|yes|on) ;;
  *) log 'AI Catalog disabled; skipping.'; exit 0 ;;
esac
[[ -n "${AI_DATA_CATALOG_URL:-}" ]] || { log 'Enabled AI Catalog URL unavailable.'; exit 1; }

# Serialize manual/service reruns on this VM.
exec 9>"${INGESTION_DIR}/.ai_catalog_bronze.lock"
flock -n 9 || { log 'Another seed is running; retry after it finishes.'; exit 1; }
WORK_DIR="$(mktemp -d /tmp/peakgear-aicat-bronze.XXXXXX)"
trap 'rm -rf "${WORK_DIR}"' EXIT

main() {
  local name
  local env_args=()
  export ASTERION_NATIVE_CATALOG_SEED=true
  export ORACLE_USER=PG ORACLE_PASSWORD="${ADB_STREAM_SCHEMA_PASSWORD:-$DBPASSWORD}"
  for name in ASTERION_NATIVE_CATALOG_SEED ORACLE_USER ORACLE_PASSWORD AI_DATA_CATALOG_ENABLED AI_DATA_CATALOG_URL AI_DATA_CATALOG_WAREHOUSE \
    AI_DATA_CATALOG_SCHEMA AI_DATA_CATALOG_NAME AI_DATA_CATALOG_STORAGE_CREDENTIAL AI_DATA_CATALOG_S3_ENDPOINT \
    GRAVITINO_S3_ENDPOINT GRAVITINO_S3_REGION GRAVITINO_S3_ACCESS_KEY_ID \
    GRAVITINO_S3_SECRET_ACCESS_KEY DBPASSWORD ADB_STREAM_SCHEMA_PASSWORD; do
    [[ -n "${!name:-}" ]] && env_args+=(--env "${name}")
  done
  podman run --rm --userns=keep-id --network=host "${env_args[@]}" \
    -v "${INGESTION_DIR}/iceberg-seeder:/workspace/seeder:ro,z" \
    -v "${INGESTION_DIR}/demodata/bronze:/workspace/app/demodata/bronze:ro,z" \
    --entrypoint python localhost/iceberg-seeder:latest /workspace/seeder/seed_designs.py || return 1

  export ORACLE_CONNECTION_STRING="$SERVICE_NAME" ORACLE_WALLET_LOCATION=/wallet
  export ORACLE_WALLET_PASSWORD="${ADB_WALLET_PASSWORD:-$DBPASSWORD}"
  for name in ORACLE_CONNECTION_STRING ORACLE_WALLET_LOCATION ORACLE_WALLET_PASSWORD; do
    env_args+=(--env "$name")
  done
  podman run --rm --pull=never --userns=keep-id --network=host "${env_args[@]}" \
    -v "${INGESTION_DIR}:/workspace/app:ro,z" -v "${WALLET_DIR}:/wallet:ro,z" \
    -v ingestion_app-node-modules:/workspace/app/node_modules -w /workspace/app \
    docker.io/node:26-bookworm node scripts/register-iceberg.js --native

}

if ! main; then
  log 'ERROR: enabled AI Catalog bronze seed incomplete; retry required.'
  exit 1
fi
