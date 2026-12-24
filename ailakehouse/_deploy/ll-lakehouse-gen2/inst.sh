#!/bin/bash

#######    S T A R T      S C R I P T    ######
#######   (this is for Oracle Linux 9)   ######

INSTALL_LOG="/home/opc/inst.log"
TOTAL_STEPS=12
CURRENT_STEP=0
CURRENT_LABEL="Starting installation"
BUILD_ARCHIVE_URL="${BUILD_ARCHIVE_URL:-}"

oci_metadata_value() {
  local key="$1"
  local value

  value="$(curl -fsS --max-time 3 -H "Authorization: Bearer Oracle" -L "http://169.254.169.254/opc/v2/instance/metadata/${key}" 2>/dev/null || true)"
  if [[ -z "${value}" || ${value} =~ '<html>' ]]; then
    return 1
  fi

  printf '%s' "${value}"
}

progress() {
  CURRENT_STEP="$1"
  CURRENT_LABEL="$2"
  local percent=$((CURRENT_STEP * 100 / TOTAL_STEPS)) width=40 filled empty complete pending
  filled=$((CURRENT_STEP * width / TOTAL_STEPS))
  empty=$((width - filled))
  printf -v complete '%*s' "${filled}" ''
  printf -v pending '%*s' "${empty}" ''
  complete=${complete// /#}
  pending=${pending// /-}
  printf '\r[%s%s] %3d%%  %s' "${complete}" "${pending}" "${percent}" "${CURRENT_LABEL}" >&3
}

on_error() {
  local status=$?
  printf '\nInstallation failed during: %s\nDetailed output: %s\n' "${CURRENT_LABEL}" "${INSTALL_LOG}" >&3
  exit "${status}"
}

ENV_FILE="/home/opc/.env"
if [[ -r "${ENV_FILE}" ]]; then
  source "${ENV_FILE}"
  if ! chmod 600 "${ENV_FILE}"; then
    printf 'Unable to restrict %s to owner-only permissions.\n' "${ENV_FILE}" >&2
    exit 1
  fi
fi

is_enabled() {
  case "${1,,}" in
    1|true|yes|on) return 0 ;;
    *) return 1 ;;
  esac
}

if [[ -z "${BUILD_ARCHIVE_URL:-}" ]]; then
  BUILD_ARCHIVE_URL="$(oci_metadata_value build_archive_url || true)"
fi
if [[ -z "${BUILD_ARCHIVE_URL:-}" ]]; then
  printf 'BUILD_ARCHIVE_URL is required in %s or OCI metadata key build_archive_url.\n' "${ENV_FILE}" >&2
  exit 1
fi
export BUILD_ARCHIVE_URL

if [[ -z "${GGSA_OSA_ARCHIVE_URL:-}" ]]; then
  GGSA_OSA_ARCHIVE_URL="$(oci_metadata_value ggsa_osa_archive_url || true)"
fi
if [[ -z "${GGSA_OSA_ARCHIVE_URL:-}" ]]; then
  printf 'GGSA_OSA_ARCHIVE_URL is required in %s or OCI metadata key ggsa_osa_archive_url.\n' "${ENV_FILE}" >&2
  exit 1
fi
export GGSA_OSA_ARCHIVE_URL

if [[ -z "${GRAVITINO_ICEBERG_REST_SERVER_ARCHIVE_URL:-}" ]]; then
  GRAVITINO_ICEBERG_REST_SERVER_ARCHIVE_URL="$(oci_metadata_value gravitino_iceberg_rest_server_archive_url || true)"
fi
if [[ -z "${GRAVITINO_ICEBERG_REST_SERVER_ARCHIVE_URL:-}" ]]; then
  printf 'GRAVITINO_ICEBERG_REST_SERVER_ARCHIVE_URL is required in %s or OCI metadata key gravitino_iceberg_rest_server_archive_url.\n' "${ENV_FILE}" >&2
  exit 1
fi
export GRAVITINO_ICEBERG_REST_SERVER_ARCHIVE_URL

exec 3>&1
sudo -v
: >"${INSTALL_LOG}"
echo "Installation started $(date -Is)" >>"${INSTALL_LOG}"
exec >>"${INSTALL_LOG}" 2>&1
set -e
trap on_error ERR

## update
progress 1 "Updating operating system"
# Keep the installed OCI tuning profile when its matching tuned update lags
# behind the newest repository version.
sudo dnf update -y --nobest

## set firewall rules
progress 2 "Configuring firewall"
sudo firewall-cmd --permanent --add-port=1522/tcp #NetSuite source database
sudo firewall-cmd --permanent --add-port=1525/tcp #Gravitino Iceberg REST API
sudo firewall-cmd --permanent --add-port=8501/tcp #GoldenGate CDC HTTP
sudo firewall-cmd --permanent --add-port=8502/tcp #GoldenGate CDC HTTPS
sudo firewall-cmd --permanent --add-port=8503/tcp #Loyalty MySQL
sudo firewall-cmd --permanent --add-port=8505/tcp #Streamlit
sudo firewall-cmd --permanent --add-port=5500/tcp #EM
sudo firewall-cmd --permanent --add-port=5501/tcp #EM
sudo firewall-cmd --permanent --add-port=7000/tcp #Django
sudo firewall-cmd --permanent --add-port=8085/tcp #GGSA OSA HTTPS
sudo firewall-cmd --permanent --add-port=8086/tcp #Sprin2
sudo firewall-cmd --permanent --add-port=8087/tcp #Sprin3
sudo firewall-cmd --permanent --add-port=8088/tcp #Sprin4
# These GGSA ports serve only same-VM and Compose clients. Close rules inherited
# from older image builds as well as keeping them closed on a fresh image.
for internal_port in 19080 9092 7077 28080 28081 28082 28083 6066 4040-4050; do
  sudo firewall-cmd --permanent --remove-port="${internal_port}/tcp" >/dev/null 2>&1 || true
done

sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" destination address="10.0.0.0/24" service name="ssh" accept'
sudo firewall-cmd --reload

#expand boot volume (https://docs.oracle.com/en-us/iaas/oracle-linux/oci-utils/index.htm#oci-growfs)
progress 3 "Expanding boot volume"
sudo /usr/libexec/oci-growfs -y

#podman and utensils - https://docs.oracle.com/en/operating-systems/oracle-linux/podman/podman-InstallingPodmanandRelatedUtilities.html
progress 4 "Installing system packages"
sudo dnf install -y oracle-epel-release-el9
sudo dnf config-manager --enable ol9_developer_EPEL
sudo dnf install -y oracle-java-jdk-release-el9
# SQLcl is distributed through Oracle Software, which is not enabled on a
# stock Oracle Linux image. Keep this repository scoped to this transaction.
sudo dnf install -y \
  --repofrompath=peakgear-oracle-software,https://yum.oracle.com/repo/OracleLinux/OL9/oracle/software/x86_64/ \
  --setopt=peakgear-oracle-software.gpgcheck=1 \
  --setopt=peakgear-oracle-software.gpgkey=file:///etc/pki/rpm-gpg/RPM-GPG-KEY-oracle \
  container-tools sqlcl jdk-26-headless git openssl
sudo dnf install -y podman-compose
sudo dnf -y install oraclelinux-developer-release-el9
sudo dnf -y --enablerepo=ol9_developer install python39-oci-cli python3.9-pip
# sudo dnf -y install maven

progress 5 "Installing Python tools"
sudo dnf install -y python3.11 python3.11-pip

sudo pip3.11 install oracledb dotenv requests

sudo pip3.11 install --upgrade podman-compose

progress 6 "Authenticating container registry"
exec 1>&3 2>&3
echo
if [[ -n "${CON_USER:-}" && -n "${CON_TOK:-}" ]]; then
  echo "Logging in to container-registry.oracle.com using CON_USER and CON_TOK."
  if ! printf '%s' "${CON_TOK}" \
    | podman login --username "${CON_USER}" --password-stdin container-registry.oracle.com; then
    exec >>"${INSTALL_LOG}" 2>&1
    unset CON_TOK
    printf '\nInstallation failed during: %s\nDetailed output: %s\n' "${CURRENT_LABEL}" "${INSTALL_LOG}" >&3
    exit 1
  fi
else
  if [[ -n "${CON_USER:-}" || -n "${CON_TOK:-}" ]]; then
    echo "Both CON_USER and CON_TOK are required for automatic registry login."
  fi
  echo "Log in to container-registry.oracle.com with your Oracle email address and auth token."
  if ! podman login container-registry.oracle.com; then
    exec >>"${INSTALL_LOG}" 2>&1
    unset CON_TOK
    printf '\nInstallation failed during: %s\nDetailed output: %s\n' "${CURRENT_LABEL}" "${INSTALL_LOG}" >&3
    exit 1
  fi
fi
unset CON_TOK
exec >>"${INSTALL_LOG}" 2>&1

#set up user and group for podman
progress 7 "Configuring Podman"
sudo loginctl enable-linger 'opc'
sudo setsebool -P container_manage_cgroup on

#git clone the compose sources to be added
#git clone --recurse-submodules --depth 1 git@github.com:oracle-livelabs/demo-code.git compose2cloud


#aliases (source manually for now)
# mkdir -p ~/.config/jambo
# chmod +x /home/opc/init/alias.sh
# cp /home/opc/init/alias.sh ~/.config/jambo/.

echo "alias check='watch systemctl --user status user-podman.service'" >> ~/.bash_profile
echo "alias stopp='systemctl --user stop user-podman.service'" >> ~/.bash_profile
echo "alias cleanup='systemctl --user stop user-podman.service && rm -rf compose2cloud/ ; rm -rf .config/systemd/user/ ; rm -rf .oci ; podman stop jupyterlab ; podman stop demo ; buildah rm --all ; podman system prune --all --force ;rm -rf ~/tmp ; systemctl --user daemon-reload'" >> ~/.bash_profile

source ~/.bash_profile


## Generic own-tenancy installs must not use a shared LiveLabs bootstrap or its
## environment-specific hostnames. LiveLabs builds opt in with an explicit URL.
if is_enabled "${ENABLE_LIVELABS_FIRSTBOOT:-false}"; then
  if [[ -z "${LIVELABS_FIRSTBOOT_URL:-}" ]]; then
    printf 'LIVELABS_FIRSTBOOT_URL is required when ENABLE_LIVELABS_FIRSTBOOT is enabled.\n' >&2
    exit 1
  fi
  progress 8 "Applying LiveLabs configuration"
  curl --fail --silent --show-error --output /home/opc/firstboot.sh "${LIVELABS_FIRSTBOOT_URL}"
  sudo bash /home/opc/firstboot.sh
  chmod +x /home/opc/firstboot.sh
  sudo ln -sf /home/opc/firstboot.sh /var/lib/cloud/scripts/per-instance/firstboot.sh
  sudo /var/lib/cloud/scripts/per-instance/firstboot.sh
else
  progress 8 "Skipping LiveLabs configuration"
fi

## load variables (scripts, passwords, etc)
# source /home/opc/init/variable.sh
# chmod +x /home/opc/init/*.sh

## create the compose script folder and files
mkdir -p /home/opc/.config/systemd/user

##############################################
#### U P D A T E      U R L              ####
##############################################
## update the url to build.zip
################################################ 
## this should point to the custom service file for your workshop

progress 9 "Downloading and extracting application files"
curl --fail --silent --show-error --output /home/opc/build_dev.zip "${BUILD_ARCHIVE_URL}"
# The release includes an installer too; keep the script currently running.
unzip -oq /home/opc/build_dev.zip -x '*inst.sh' -d /home/opc/
rm /home/opc/build_dev.zip

# AI Hub is selected when this custom image is built. Persist only this
# non-secret boolean so VMs created from the image do not need Terraform
# metadata or a runtime .env setting to make the same selection.
mkdir -p /home/opc/bootstrap
AIHUB_IMAGE_DEFAULT_FILE="/home/opc/bootstrap/aihub-image-default.env"
AIHUB_IMAGE_DEFAULT=false
if is_enabled "${AIHUB:-false}"; then
  AIHUB_IMAGE_DEFAULT=true
fi
AIHUB_IMAGE_DEFAULT_TMP="${AIHUB_IMAGE_DEFAULT_FILE}.tmp"
printf 'AIHUB=%s\n' "${AIHUB_IMAGE_DEFAULT}" > "${AIHUB_IMAGE_DEFAULT_TMP}"
chmod 600 "${AIHUB_IMAGE_DEFAULT_TMP}"
mv -f "${AIHUB_IMAGE_DEFAULT_TMP}" "${AIHUB_IMAGE_DEFAULT_FILE}"
unset AIHUB_IMAGE_DEFAULT AIHUB_IMAGE_DEFAULT_FILE AIHUB_IMAGE_DEFAULT_TMP

OSA_ARCHIVE_NAME="${GGSA_OSA_ARCHIVE:-p40171565_263000_Linux-x86-64.zip}"
OSA_ARCHIVE_SHA256="86a233f17142d76e72f7c3e63ec907bee759e0debbda1eb7ec747392a239b0ae"
OSA_ARCHIVE_URL="${GGSA_OSA_ARCHIVE_URL}"
OSA_ARCHIVE_DIR="/home/opc/ingestion/ggsa"
OSA_ARCHIVE_PATH="${OSA_ARCHIVE_DIR}/${OSA_ARCHIVE_NAME}"

progress 10 "Preparing GoldenGate installer"
mkdir -p "${OSA_ARCHIVE_DIR}"
verify_osa_archive() {
  printf '%s  %s\n' "${OSA_ARCHIVE_SHA256}" "$1" | sha256sum --check --status
}

if [[ ! -s "${OSA_ARCHIVE_PATH}" ]] || ! verify_osa_archive "${OSA_ARCHIVE_PATH}"; then
  OSA_ARCHIVE_TMP="$(mktemp "${OSA_ARCHIVE_DIR}/.osa-download.XXXXXX")"
  if ! curl --fail --silent --show-error --output "${OSA_ARCHIVE_TMP}" "${OSA_ARCHIVE_URL}"; then
    rm -f "${OSA_ARCHIVE_TMP}"
    echo "Failed to download OSA installer archive." >&2
    exit 1
  fi
  if ! verify_osa_archive "${OSA_ARCHIVE_TMP}"; then
    rm -f "${OSA_ARCHIVE_TMP}"
    echo "GoldenGate installer SHA-256 mismatch. GGSA_OSA_ARCHIVE_URL must point to Oracle patch 40171565 for Linux x86-64." >&2
    exit 1
  fi
  chmod 644 "${OSA_ARCHIVE_TMP}"
  mv -f "${OSA_ARCHIVE_TMP}" "${OSA_ARCHIVE_PATH}"
fi

GRAVITINO_ARCHIVE_NAME="${GRAVITINO_ICEBERG_REST_SERVER_ARCHIVE:-gravitino-iceberg-rest-server-0.7.0-incubating-SNAPSHOT-bin.zip}"
GRAVITINO_ARCHIVE_URL="${GRAVITINO_ICEBERG_REST_SERVER_ARCHIVE_URL}"
GRAVITINO_ARCHIVE_DIR="/home/opc/ingestion/gravitino/dist"
GRAVITINO_ARCHIVE_PATH="${GRAVITINO_ARCHIVE_DIR}/${GRAVITINO_ARCHIVE_NAME}"
GRAVITINO_ARCHIVE_TMP="/tmp/${GRAVITINO_ARCHIVE_NAME}.$$"

progress 10 "Preparing Gravitino Iceberg REST server"
mkdir -p "${GRAVITINO_ARCHIVE_DIR}"
if [ ! -s "${GRAVITINO_ARCHIVE_PATH}" ]; then
  if [ -f "${GRAVITINO_ARCHIVE_URL}" ]; then
    cp "${GRAVITINO_ARCHIVE_URL}" "${GRAVITINO_ARCHIVE_TMP}" \
      && mv "${GRAVITINO_ARCHIVE_TMP}" "${GRAVITINO_ARCHIVE_PATH}" \
      && chmod 644 "${GRAVITINO_ARCHIVE_PATH}" \
      || { rm -f "${GRAVITINO_ARCHIVE_TMP}"; echo "Failed to stage Gravitino archive."; exit 1; }
  else
    curl --fail --silent --show-error --output "${GRAVITINO_ARCHIVE_TMP}" "${GRAVITINO_ARCHIVE_URL}" \
      && mv "${GRAVITINO_ARCHIVE_TMP}" "${GRAVITINO_ARCHIVE_PATH}" \
      && chmod 644 "${GRAVITINO_ARCHIVE_PATH}" \
      || { rm -f "${GRAVITINO_ARCHIVE_TMP}"; echo "Failed to download Gravitino archive."; exit 1; }
  fi
fi

progress 11 "Caching offline container images and dependencies"
(
  cd /home/opc/ingestion
  /usr/local/bin/podman-compose -f compose.yml --profile seed build ggsa gravitino iceberg-seeder

  # Every Compose image must already be on the captured VM; LiveLabs cannot
  # reach public registries when an instance is created from this image.
  for profile in seed aihub; do
    while IFS= read -r image; do
      image="${image#\"}"
      image="${image%\"}"
      [[ -n "${image}" ]] || continue
      if ! podman image exists "${image}"; then
        podman pull "${image}"
      fi
    done < <(/usr/local/bin/podman-compose -f compose.yml --profile "${profile}" config | awk '$1 == "image:" { print $2 }' | sort -u)
  done

  # Populate named dependency volumes without running the app or the signal
  # generator, whose Compose network namespace requires the GGSA service.
  for dependency_volume in app-node-modules frontend-node-modules signal-generator-node-modules; do
    podman volume create --label io.podman.compose.project=ingestion "ingestion_${dependency_volume}"
  done
  podman run --rm --workdir /workspace/app \
    -v /home/opc/ingestion:/workspace/app:z \
    -v ingestion_app-node-modules:/workspace/app/node_modules \
    -v ingestion_frontend-node-modules:/workspace/app/frontend/node_modules \
    docker.io/node:26-bookworm sh -lc 'npm ci --include=dev && cd frontend && npm ci --include=dev'
  podman run --rm --workdir /workspace/generator \
    -v /home/opc/ingestion/signal-generator:/workspace/generator:z \
    -v ingestion_signal-generator-node-modules:/workspace/generator/node_modules \
    docker.io/node:26-bookworm sh -lc 'npm ci --omit=dev'
)

progress 12 "Installing first-boot release service"
sudo install -m 0644 /home/opc/bootstrap/peakgear-release.service /etc/systemd/system/peakgear-release.service
sudo systemctl daemon-reload
sudo systemctl enable peakgear-release.service

printf '\nInstallation complete.Detailed output: %s\n' "${INSTALL_LOG}" >&3

printf '\nOffline images and dependencies are staged. Run prepare-custom-image.sh before capturing the image.'

#######    E N D      S C R I P T    ######
