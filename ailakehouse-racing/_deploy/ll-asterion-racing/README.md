# Asterion Racing LiveStack deployment

The first deployment slice uses the PeakGear React, Express, Oracle Autonomous Database, Private AI, and Oracle Linux Podman Compose pattern. Use a dedicated Oracle AI Database 26ai schema. The schema requires native JSON, JSON Relational Duality, SQL property graphs, Spatial, and AI Vector Search. The existing PeakGear LiveLabs infrastructure is the reference for future OCI metadata, Terraform, and base-image packaging integration.

## Provision the database

1. Create the dedicated `ASTERION` schema in the workshop ADB and assign a quota. Grant it session, table, view, property graph, and mining-model privileges, plus execution on `DBMS_VECTOR` and read access to `DATA_PUMP_DIR`. For automatic model staging, grant execution on `DBMS_CLOUD` and write access to that directory. Keep the application credentials in the host environment and wallet outside the release payload.
2. Stage `all_MiniLM_L12_v2.onnx` in the ADB `DATA_PUMP_DIR`, following PeakGear's `db/data/onnx` model instructions, or set `ONNX_MODEL_URL` to an authorized Object Storage URL for that artifact. When the model is missing and a URL is supplied, the loader stages it through `DBMS_CLOUD.GET_OBJECT` and registers it through `DBMS_VECTOR.LOAD_ONNX_MODEL`. An already registered model is reused.
3. In `ingestion/`, copy `.env.example` to `.env` and enter the schema credentials and connection configuration. For mutual TLS, set `ADB_WALLET_DIR` to the provisioned wallet directory, `CONTAINER_WALLET_LOCATION=/wallet`, and the wallet password. Create the local mount directory even for walletless use. Authenticate Podman to Oracle Container Registry if the Private AI image requires it.

## Build and start

Run these commands from `ingestion/` on the workshop VM.

```sh
podman-compose build app
podman-compose run --rm --no-deps app npm run load -- --schema
podman-compose up -d app
podman-compose ps
```

Open port 8505 on the workshop endpoint. Private AI must pass its service health check before Compose starts the app. The app exposes an Oracle-backed health check at `/api/health` and warms missing drawing embeddings after startup, retrying transient failures. To rebuild every drawing embedding after changing the image model or drawings, run `podman-compose exec app npm run index:images` once Private AI is healthy. The schema-and-seed command can be rerun after a failed setup. It retains existing operational records and reprocesses Silver telemetry and text embeddings.

### Oracle Linux startup

The user units in `init/` assume `~/asterion/ingestion`, a configured `.env` and wallet, and a prebuilt application image. Install both units into the user systemd unit directory and enable `asterion-podman.service`. As in PeakGear, a one-shot ADB initialization unit runs before the Compose app unit. The Compose services use the same application and initialization entry points as local development. The existing image build remains usable while future LiveLabs provisioning adds its OCI metadata, wallet, and service setup around those entry points. Compose accepts `DBCONNECTION`, `ADB_STREAM_SCHEMA_USER`, `ADB_STREAM_SCHEMA_PASSWORD`, and `ADB_WALLET_PASSWORD` from that host configuration. Set `CONTAINER_WALLET_LOCATION=/wallet` when provisioning a wallet.

## Local development

In `ingestion/`, install both package sets with `npm ci` and `npm --prefix frontend ci`. Export the Oracle environment, plus `PRIVATEAI_BASE_URL` if the service runs outside Compose. Run the loader, then start the API with `npm start` and the frontend with `npm --prefix frontend run dev` in separate shells. Set `IMAGE_INDEX_WARMUP=true` for startup indexing, or run `npm run index:images` when Private AI is ready.

The Vite dev server and production-bundle preview proxy API requests to `http://127.0.0.1:3001` by default. Set `ASTERION_API_TARGET` before starting Vite to point to a different endpoint, such as a locally running Compose app on port 8505. When the backend is unavailable, the UI shows a service message and leaves the welcome and navigation accessible. The backend supplies all dashboard results.

## Data flow

- **Bronze** contains the replayable telemetry JSON Lines and racing seed manifest. Oracle stores incoming telemetry as native JSON.
- **Silver** extracts typed measurements with `JSON_TABLE` and derives power reductions from requested and delivered power. The seed also loads normalized reference, evidence, and readiness records.
- **Gold** serves operational telemetry, cooling-design watch metrics, and sourcing eligibility through views over Silver and the reference entities. The watch view traverses the cooling requirement graph, and its API applies Oracle vector similarity. The detail API calculates site distances with Oracle Spatial and reads a native JSON Relational Duality View for the same design.
- **Visual search** uses PeakGear's Private AI CLIP request contract to embed the supplied drawings and query image. Oracle stores the resulting vectors and ranks the matches. Reindex when changing the image model.

## Full workshop services

The app continues to use the same ADB and Express backend. The ingestion and catalog services are opt-in Podman Compose profiles so a deployment can validate them independently. Configure URLs and database credentials in the existing host environment using `ingestion/.env.example`. Keep service credentials, wallets, installer archives, and signed Object Storage URLs out of release archives.

| Capability | Setup | Verification |
| --- | --- | --- |
| Native Select AI and agents | Grant package access, configure OCI Generative AI network access for ADB, and provision the OCI credential in the application schema. Set `OCI_GENAI_CREDENTIAL_NAME`, then run `podman-compose exec app npm run setup:ai`. | Check profile and team status in the app. Run a SQL-backed question and inspect the two native agent tool calls. |
| Oracle Machine Learning | Grant access to `DBMS_DATA_MINING`, then run `podman-compose exec app npm run load -- --models`. Set `ASTERION_TRAIN_MODELS=true` for automatic rebuilds. Training uses five earlier race and test sessions. The Highland sprint and hot-track test stay out of training. | Open Cooling and Readiness Predictions and compare observed and scored values. |
| Kafka and Stream Analytics | Build GGSA with the same licensed OSA installer ZIP expected by the reference Dockerfile. Set the GGSA credentials, ADB service and wallet and `GGSA_PUBLIC_URL`, then run `podman-compose --profile streaming up -d ggsa signal-generator`. Set `OSA_AUTO_STREAMING_PIPELINE=true` to allow the app to prepare and publish the Kafka-to-ADB pipeline after the wallet-backed ADB connection appears in Stream Analytics. For manual setup, use the lab mapping. | Publish one record and match its returned ID in the ADB Bronze landing table. |
| GoldenGate CDC | Use a separate Oracle operational source with the logging and GoldenGate grants required by the reference. Apply `db/data/cdc-source.sql` in the source schema. Set the source connection and Studio URL, then run `podman-compose --profile cdc up -d goldengate-runtime goldengate-cdc`. Configure Studio source, runtime and ADB target connections and deploy the lab mapping. | Commit a supplier timing change and verify the source change ID in the ADB mirror. |
| Iceberg REST | Stage the ADW-enabled Gravitino runtime ZIP in `ingestion/gravitino/dist/` and supply ADB wallet, catalog schema and OCI Object Storage settings. Run `podman-compose --profile iceberg up -d gravitino`, then `podman-compose --profile iceberg run --rm iceberg-seeder` once Gravitino is healthy. | Inspect Bronze catalog registration from the app and Data Transforms. |
| Data Studio and Data Transforms | Configure the service URLs and the read-capable file location. Upload `demodata/bronze/cooling_design_raw.csv` to the workshop Object Storage prefix if using cloud load. Create or import the Iceberg and ADB connections and configure the lab mappings in Data Transforms. | Follow the independent batch-load, catalog, AI Assist, transformation, and publication labs. |

The GoldenGate source schema is separate from the Asterion application schema. The backend still connects to ADB for application data. GGSA uses the reference Kafka/Spark/OSA runtime, the browser writes changes only to the configured CDC source, and OCI Object Storage provides the Iceberg warehouse.

When promoting this to a managed LiveLabs deployment, the user units and Compose profiles are the service entry points for the OCI provisioning and first-boot layer.

## Package the host application

Build a deterministic host ZIP with `python3 scripts/build-host-payload.py /tmp/asterion-host.zip`. It contains only `init/` and `ingestion/`, validates the required paths, and excludes wallet material, private environment files, dependency trees and staged installer ZIPs. Stage Oracle runtime archives separately on the build host.

### Hosted first boot and readiness

The Asterion VM image contains `bootstrap/asterion-release.service`. It reads `release_zip_url` from OCI metadata, stages the Vault runtime and mTLS wallet, initializes the schema and models, and then launches the enabled Compose profiles. The provisioner publishes the Bronze file URL to the application. With the hosted configuration, the Stream Analytics pipeline must be published and running. The Iceberg seeder publishes a second metadata representation with native OCI paths for ADB, without altering the REST catalog snapshot. First boot registers and verifies the ADB external table against that metadata.

The load balancer checks `/api/ready`. This endpoint stays unavailable until the configured startup checks and integration setup finish. `/api/health` continues to check the application and ADB independently. Use `journalctl -u asterion-release.service` and `systemctl --user status asterion-podman.service` when investigating startup.

### Hosted CDC

The hosted Terraform enables both `cdc` and `cdc-source` profiles. The supplier Oracle Database Free container uses reservation-scoped administrator, supplier, and capture passwords. Its startup hook checks ARCHIVELOG, enables database and table supplemental logging and GoldenGate, and installs the supplier schema and capture grants. The source listener stays on the Compose network. First boot configures the ADB target's built-in `GGADMIN`, waits for the supplier database and Studio, then creates the Studio connections, uploads the target wallet, and prepares the credential aliases, CDC pipeline, and job. The lab starts the prepared job in Studio.

Standalone environments can override the source settings and omit `cdc-source` from `COMPOSE_PROFILES` to use an existing Oracle source. An mTLS external source needs its own wallet and corresponding Studio connection and runtime alias.

### Hosted Data Transforms

The hosted Terraform enables ADB Data Transforms and supplies its origin. First boot signs in with the generated ADB admin credentials, selects the service-provisioned Oracle wallet connection by the reservation's database alias, configures the ASTERION schema credentials, and creates the reservation's Iceberg REST connection. It verifies both connections through the ODI agent, registers the Iceberg Gold schema, reverse-imports the Oracle datastores, and prepares the mapping and publication load. The lab runs and verifies the jobs. `DT_BASE_URL` and `DT_REVERSE_AGENT` can override service discovery in environments that require it.

### Resource Manager stack and Vault runtime

The Terraform stack is in `terraform/`. It creates an Autonomous Data Warehouse and an Oracle Linux compute instance in an existing subnet and security groups. Supply an Asterion base image with the bootstrap files, systemd release unit, OCI Python SDK, Podman Compose, and any licensed service runtimes staged. Enable the `opc` user session lifecycle on the image.

Configure an instance principal that can read the designated Vault secret and generate the ADB wallet. The Vault secret contains the runtime dotenv values, including the Asterion schema password, ADB admin password for one-shot schema creation, wallet password, and any approved service settings. Use unquoted passwords in the Vault values and keep the admin password consistent with the database stack variable. Instance metadata passes only the Vault secret OCID, ADB ID, service alias, and the signed release URL. The first-boot service stages the wallet and runtime file with owner-only permissions. ADMIN credentials are scoped to the one-shot schema command. Existing deployments can supply the owner-only runtime file and a pre-provisioned schema instead.

Populate `ASTERION_ADMIN_TOKEN` for the operator dataset controls and use `ENABLE_DATABASE_GOVERNANCE=true` after granting the Asterion schema access to `DBMS_RLS`. Workshop personas are for exploring fictional row scopes. The operator token separately protects the dataset controls. An audit administrator can apply `ingestion/db/data/admin-audit.sql` for unified order-access auditing.

### Optional cross-source catalogs

The operator catalog controls mount a preconfigured supplier source through `DBMS_CLOUD_ADMIN.CREATE_DATABASE_LINK` and `DBMS_CATALOG.MOUNT_DB_LINK`. For the AWS Glue path, provision the regional AWS access and required ACL in ADB, supply the name of an existing ADB credential, and use the operator **Mount AWS Glue** control. Neither flow requires cloud credentials in the attendee browser.

### Build and capture the reusable image

On a build-only Oracle Linux VM, install Podman, Podman Compose, and the OCI Python SDK, then run `./inst.sh /tmp/asterion-host.zip` as `opc`. Authenticate to Oracle Container Registry when required. Stage any licensed GGSA and Gravitino archives before enabling their build flags. The installer caches the app image and records the packaged release checksum, so first boot can reuse the image when the host payload matches. Set `ASTERION_STAGE_STREAMING=true`, `ASTERION_STAGE_CDC=true`, or `ASTERION_STAGE_ICEBERG=true` to prebuild or pull those optional service images.

Run `./prepare-custom-image.sh /tmp/asterion-host.zip` with the same `ASTERION_STAGE_*` flags before capturing the build VM. It checks the installed bootstrap, cached images and service enablement, and rejects a VM with an Asterion runtime environment or wallet. Keep the build repository free of local runtime secrets and remove any registry credentials from the capture VM according to the image build procedure.

For an mTLS CDC source, set the host source wallet directory, set `CDC_SOURCE_WALLET_LOCATION=/source-wallet` and add `-f compose.source-tls.yml` after `-f compose.yml`. The application keeps the source wallet separate from the ADB target wallet. Configure the same source TLS connection through the supported GoldenGate Studio connection settings. The systemd app unit selects the overlay when the source wallet location is set in the runtime file.

A managed host can publish the Bronze files during first boot. Set `BRONZE_BUCKET_NAMESPACE`, `BRONZE_BUCKET_NAME`, and optionally `BRONZE_OBJECT_PREFIX` in the runtime secret. The instance principal needs permission to write the two workshop objects and create a read-only, prefix-scoped pre-authenticated request in that bucket. The batch lab receives the resulting 96-hour URL through the application. A supplied `BRONZE_DATA_PAR_URL` takes precedence.

## Hosted catalog, federation, and operator lifecycle

When the runtime secret includes the native warehouse registration settings, startup grants Asterion catalog access, verifies the service token and its namespace access, publishes the four Bronze datasets to the native catalog, and mounts it in ADB. The existing Gravitino REST pipeline stays available for the workshop processing flow. Select AI setup also creates the `DATASTUDIO_PROFILE` with the reservation's GenAI credential. First boot enables the ORDS schema and retrieves native tool URLs when the instance principal can read the ADB resource. Explicit tool URLs are preserved.

To start the bundled PostgreSQL test-session, MySQL kit-stock, and MongoDB inspection sources, supply `ASTERION_FEDERATION_LOCAL=true` through the existing runtime configuration. Each source has a reader identity and separate administrator credentials derived per reservation when overrides are absent. Local ports bind to loopback by default. For ADB federation, configure approved ADB-reachable DNS endpoints as `FEDERATION_POSTGRES_HOST`, `FEDERATION_MYSQL_HOST`, and `FEDERATION_MONGODB_HOST` and supply the reader passwords for externally managed sources. Set matching ports where needed. First boot creates and verifies the configured links and mounts. The operator page exposes the same mount actions. The current hosted Terraform has no listeners for these protocols. Use approved routing and ingress rules before enabling remote access.

Dataset import replaces the curated workshop dataset atomically, while Restore and Reset return it to the packaged baseline. The database tracks the job and active data source across app restarts. The job stops and rewinds configured replay, clears its ADB landing and the lab Silver table, reindexes drawings when enabled and rebuilds the models when enabled. The dataset timestamp prevents older queued events and CDC changes from changing the restored dashboard. The GoldenGate mirror retains replicated rows so an update can still find its target. Read-only source fixtures and Bronze Iceberg snapshots are shared, stable reference data. The job drops only this reservation's `gold.cooling_design_ready` catalog table, with object purge disabled. Run the prepared publication job again to recreate it. An external-service failure after the Oracle commit is recorded as a failed job that can be retried. Schedule resets between exercises, while Data Transforms jobs are idle.

On an existing reservation, deploy the matching bootstrap and release, run the schema loader to install the new objects, and use the operator Restore action to adopt the enriched baseline. An active custom import is preserved until an operator replaces it.

### Expected workshop data

- The dashboard stays scoped to PREV and EC-204. It shows 162 samples, 76 above the limit, 48 reductions in delivered power, three design options, and four kits pending validation. Lumen remains eligible at $26,000 and T+114 for a $30,000 budget and T+120 deadline.
- Standalone search uses 20 documents and 36 section-level passages, plus 12 indexed drawings and three held-out query drawings. The graph has 15 design-to-requirement edges and 20 requirement-to-document citations. Find QA-52 in the impact query to trace shared fixture evidence across alternative designs.
- Seven independent race or test fixtures add 742 samples. Earlier traces train the models, while the Highland sprint and hot-track test are held out. No sample after the evaluation session boundary is used as a training label.
- The four orders provide draft, delivered and quality-hold outcomes. The earlier Lumen order uses the reserve staging route and has completed inspections. The current Lumen order retains pending staffing and release approval.
- Bronze contains `cooling_design_raw`, `cooling_test_sessions`, `cooling_requirements` and `cooling_design_changes`. Publish the base three design rows, run the delta mapping to update B and insert B-R2 in Silver, then rerun the Gold publication. B-R2 stays in the lab pipeline and does not enter the canonical design comparison.

### Federated relationship check

In the mounted catalogs, start with PostgreSQL session `T-198-AR-01`. Join its `design_id` to MySQL `kit_stock.design_id` and join MySQL `program_id` and `design_id` to MongoDB `inspection_reports`. For the row with stock ID `ST-BRK-E`, expect Design B, site EAST, program HIST-201, one free unit and the accepted historical inspections for KIT-PO-201. Cross-check the same inspection and kit IDs in ADB. Filtering by program and stock ID avoids combining inspections across unrelated B orders. The fixture identifiers and expected result can be checked before deployment. The private ADB links and remote joins need a live reservation.

Use the same `ASTERION_STAGE_*` switches when running the installer and the pre-capture script. For a full build, run `./prepare-custom-image.sh /tmp/asterion-host.zip`. It verifies the archive against the image checksum, checks offline images and the KafkaJS dependency volume, refuses to capture a deployed instance, and clears the build registry login and disposable Compose volumes. Independently check a published download with `python3 scripts/build-host-payload.py --verify /path/to/asterion-host.zip EXPECTED_SHA256`. Restrict the build to disposable registry credentials and remove the source checkout, licensed installer ZIPs, and temporary downloads from the boot volume after preflight and before capture.

The hosted Racing stack enables private federation using reservation-private DNS and the OCI primary VNIC address. It initializes ADB private outbound routing before mounting the three catalogs. The standalone Compose flow keeps its loopback defaults. Native Oracle tool links in a private reservation require the platform's approved private browser or proxy path.
