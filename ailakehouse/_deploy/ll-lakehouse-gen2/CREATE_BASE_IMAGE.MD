# Create a Lakehouse Gen2 OCI Custom Image

The Lakehouse Gen2 image contains Oracle Linux 9, the first-boot downloader,
the Podman images, and the Node dependency caches. A new VM downloads the
matching host payload on first boot and configures the app and its database
using the deployment's Terraform metadata. The finished deliverables are the
OCI custom image OCID and the matching read URL for `peakgear-host.zip`.

## Before you start

- Use the intended Gen2 revision in `ailakehouse/_deploy/ll-lakehouse-gen2`.
  Build from a clean checkout. The archive script packages files from the
  working directory, including untracked files that its filters allow.
- On the workstation, have Bash, Python 3, `zip`, and `unzip`.
- Have access to an OCI build compartment and an Object Storage location for
  both archives. Use a candidate-only prefix or bucket for testing each new
  image and payload pair.
- Have the approved GGSA/OSA and Gravitino archives and an Oracle Container
  Registry account with an auth token.
- Have a Terraform test environment where you can launch a fresh stack with
  the new custom image.

## 1. Build the application archives

On your workstation, run the archive builder from the Gen2 directory.

```bash
scripts/build-rc-zip.sh
```

The script builds `peakgear-release.zip` and `peakgear-host.zip` from the same
staged files and verifies both. Confirm that the command finishes with these
messages in the output.

- `RC archive verified`
- `Manual upload required to Object Storage`

Keep both filenames. Record the source commit and hashes for the pair
(`shasum -a 256 peakgear-release.zip peakgear-host.zip` on macOS, or
`sha256sum peakgear-release.zip peakgear-host.zip` on Linux).

Manually upload both files to the candidate location and obtain separate HTTPS
read URLs for them. For a private bucket, create an object-level read
pre-authenticated request (PAR) for each. Download each uploaded object with
its read URL and compare its hash with the local file before proceeding.
Keep the URLs with the release credentials.

| File | Used by | Setting |
| --- | --- | --- |
| `peakgear-release.zip` | `inst.sh` on the build VM | `BUILD_ARCHIVE_URL` in the build `.env` |
| `peakgear-host.zip` | `peakgear-release.service` on each new VM | Terraform `release_zip_url`, passed through to instance metadata |

The shared release location is the `livelabsfiles` bucket under
`peakgear/ai-lh-data/`. Every new VM pointed at that location gets the object
currently served there. Use the candidate URLs through validation in step 9.

## 2. Create the OCI build VM

In OCI Console, open **Compute → Instances → Create instance**. Select the
build compartment and region, an Oracle Linux 9 platform image, and an
x86-64 shape compatible with the target stack. The HTTPS Terraform stack
defaults to `VM.Standard.E5.Flex`. Give the build VM at least 4 OCPUs, 44 GB
RAM, and a 250 GB boot volume. Add your build SSH public key and use a subnet
with SSH access for the operator and outbound HTTPS for packages, archives,
and container registries. Verify that you can connect as `opc`.

Use a fresh, dedicated build VM and run the build as `opc` so the offline
images and volumes land in the Podman storage that the deployed app will use.

## 3. Prepare the build environment

Make a private copy of [`.env.example`](.env.example) on your workstation.

```bash
(umask 077; cp -n .env.example .env.kev)
chmod 600 .env.kev
```

Edit `.env.kev` and check these build inputs:

- `BUILD_ARCHIVE_URL`: a working read URL for `peakgear-release.zip`.
- `GGSA_OSA_ARCHIVE_URL`: a read URL for the separate Oracle installer
  `p40171565_263000_Linux-x86-64.zip` (GGSA 26.3.0.0.0). The installer
  verifies the ZIP against the pinned SHA-256 before building GGSA. See
  [Oracle installer download details](ingestion/osa-installer/OSA_INSTALLER_DOWNLOAD.txt).
- `GRAVITINO_ICEBERG_REST_SERVER_ARCHIVE_URL`: a working read URL or an absolute
  path to the archive on the build VM.
- `CON_USER` and `CON_TOK`: valid Oracle Container Registry credentials for
  unattended login. Otherwise the installer prompts for interactive login.
- `AIHUB`: set to `true` for the optional MongoDB profile or `false` for the
  standard image. The installer records this choice in the image.
- `ENABLE_LIVELABS_FIRSTBOOT`: leave at `false` for the standard build. If the
  build requires LiveLabs integration, set it to `true` and provide an approved,
  reachable `LIVELABS_FIRSTBOOT_URL`. The installer runs that script during build.

The following local OCI identity values may remain placeholders for image
staging: `pem_key_fingerprintlocal`, `user_ocidlocal`, `tenancy_ocidlocal`,
`compartment_ocidlocal`, `region_identifierlocal`, and `ai_endpoint_regionlocal`.
Keep `oci_auth_typelocal=api_key`. The installer does not validate these values
for staging; a deployed VM needs working runtime settings from metadata.

Leave the ADB connection, wallet, and GenAI credentials for the Terraform
test deployment in step 8.

## 4. Copy the build inputs and run the installer

Set `BUILD_VM_IP` on your workstation to the IP or hostname you use for SSH.
Copy `inst.sh` from the same Gen2 revision used to build the archives.

```bash
scp inst.sh .env.kev opc@"${BUILD_VM_IP}":/home/opc/
```

Log in and rename `.env.kev` to `.env`.

```bash
ssh opc@"${BUILD_VM_IP}"
cd /home/opc
mv .env.kev .env
chmod 600 .env
chmod 700 inst.sh
bash -n inst.sh
bash -n .env
```

Do not print or copy the complete `.env` contents into logs, tickets, or chat.

From `/home/opc`, run the installer as `opc`.

```bash
./inst.sh
```

When both `CON_USER` and `CON_TOK` are populated, the installer uses them for a
non-interactive login to `container-registry.oracle.com`. The token is passed to
Podman through standard input and is not printed. If either value is absent, the
installer stops at the normal interactive login prompt and waits for your Oracle
email address and auth token.

The installer writes detailed output to `/home/opc/inst.log`. It builds and
caches the container images and Node dependencies, then installs and enables
`peakgear-release.service` for provisioned VMs. It does not start the
application stack as part of image staging.

If installation fails, inspect the log before rerunning.

```bash
tail -n 200 /home/opc/inst.log
```

## 5. Verify the staged image inputs

After the installer succeeds, check the first-boot service, seeder image, and
three offline dependency volumes:

```bash
systemctl is-enabled peakgear-release.service
podman image exists localhost/iceberg-seeder:latest
podman volume exists ingestion_app-node-modules
podman volume exists ingestion_frontend-node-modules
podman volume exists ingestion_signal-generator-node-modules
```

The service should report `enabled`; the `podman` commands should exit
successfully. The preparation script performs the complete local preflight,
including all rendered Compose images and the required dependency files, before
it removes any runtime state. These checks do not test database connectivity,
GenAI, Data Transforms, or the running application. Verify those on a VM
provisioned from the captured image.

## 6. Clean the build VM before capture

This is the destructive final step. Before deleting anything, the script checks
that every rendered Compose image is local, the Iceberg seeder image is built,
and the Node dependency volumes contain OracleDB, Vite, and KafkaJS. If any
artifact is missing, it exits without running Compose cleanup or removing
credentials.

After the preflight passes, it removes the build `.env`, wallet, generated OCI
and TLS keys, logs, compose containers, sensitive runtime volumes, attached
anonymous volumes, and environment-specific bootstrap markers. It also removes
persistent Podman and Docker-compatible registry authentication files. It
retains the built container images and these three offline dependency volumes.

- `ingestion_app-node-modules`
- `ingestion_frontend-node-modules`
- `ingestion_signal-generator-node-modules`

Run the cleanup as `opc`. It stops the services itself.

```bash
cd /home/opc
bash ./prepare-custom-image.sh
```

Confirm that cleanup finished by checking for the final message.

```text
Done. Offline images and dependency volumes are retained; host payload and sensitive runtime state are removed.
```

Run the following checks. The subshell exits at the first failed command.

```bash
(
  set -e
  set -o pipefail
  systemctl is-enabled peakgear-release.service
  test ! -e /home/opc/init
  test ! -e /home/opc/ingestion
  test -e /home/opc/bootstrap/firstboot.py
  test ! -e /home/opc/.env
  test ! -e /home/opc/inst.log
  test ! -e /home/opc/.oci
  test ! -e /home/opc/.config/containers/auth.json
  test ! -e /home/opc/.docker/config.json
  podman image exists localhost/iceberg-seeder:latest
  test -z "$(podman ps --all --filter label=io.podman.compose.project=ingestion -q)"
  podman volume exists ingestion_app-node-modules
  podman volume exists ingestion_frontend-node-modules
  podman volume exists ingestion_signal-generator-node-modules
  podman volume ls --filter label=io.podman.compose.project=ingestion --format '{{.Name}}' | sort
)
```

The `test` commands produce no output when successful. The final command must
show exactly the three dependency volumes listed above and no runtime volume.
The cleanup script also verifies that no project container or unexpected
project-labeled volume remains.

## 7. Capture the OCI custom image

1. In OCI Console, open **Compute → Instances** and select the cleaned build VM.
   Select **Stop** and wait for **Stopped**. Leave the VM stopped after cleanup.
2. On the instance details page, select **Actions → More actions → Create
   custom image**, or **More actions → Create custom image**, depending on the
   Console layout.
3. Choose the destination compartment, give the image a unique name such as
   `lakehouse-gen2-YYYY-MM-DD-r1`, and select **Create custom image**.
4. Open **Compute → Custom Images** in that region and compartment. Wait for the
   image to become **Available**, check that it supports the deployment shape,
   and record its name, OCID, region, and compartment with the archive hashes
   and Gen2 source commit.

See [OCI Creating Custom Images](https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/custom-images-create.htm).

## 8. Launch a test stack with the image

Use a fresh test deployment of `terraform/ds-jup-ai-plat-dev-https` in a
region and compartment with access to the image. Supply the normal LiveLabs
stack inputs and override these variables for the test.

| Variable | Test value |
| --- | --- |
| `use_marketplace_image` | `false` for the OCI custom image |
| `instance_image_id` | OCID recorded in step 7 |
| `release_zip_url` | HTTPS OCI Object Storage read URL for the candidate `peakgear-host.zip` |
| `ociGenAiRegion` | Valid region for the configured GenAI model |
| `resUserPublicKey` | Test operator's SSH public key to enable on-VM validation |

Use test variables in your Terraform runner or Resource Manager stack so the
shared defaults stay available for existing deployments. Review the plan for
the fresh stack and apply it. Terraform provides the ADB connection, wallet
inputs, OCI API identity, Object Storage settings, and other deployment metadata.

## 9. Verify first boot and release the image

On the new VM, log in as `opc` and run the following.

```bash
sudo journalctl -u peakgear-release.service -b --no-pager -n 100
test -f /home/opc/.peakgear-release-ready
systemctl --user status user-podman.service adb-load.service pg-iceberg-connection.service
test -f /home/opc/ingestion/.adb_load_done
podman ps
curl --fail --silent --show-error http://localhost:8505/api/demo/status
```

- The release journal should report `PeakGear release installed and services
  started`. The two marker checks should succeed, and the status response
  should report `goldDataLoaded: true` and an `aiProfile` object once setup
  completes. Open the deployed PeakGear HTTPS URL, load a data-backed screen,
  and run an Ask PeakGear query.
- If first boot fails, start with the journal. Check that the host ZIP URL
  is valid, reachable from the VM, and serves the expected archive. If the
  payload is installed, check the wallet, database load, and app unit logs. See
  [Terraform deployment validation](terraform-readme.md#terraform-deployment-validation).
- After the test passes, publish both validated archives if the deployment uses
  the shared location in step 1. Verify both shared objects by download and
  hash before launching against them. If either upload fails, finish publishing
  and verifying the pair before switching the deployment. Set the approved
  deployment's `instance_image_id` and `release_zip_url` together. Retain the
  previous image OCID and matching host ZIP so the pair can be restored.
- Retire the disposable build credentials after capture. Keep the read URL
  used by deployed images valid for as long as new VMs need to boot from it.
