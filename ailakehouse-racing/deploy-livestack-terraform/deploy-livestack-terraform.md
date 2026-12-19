# Deploy Asterion Racing on OCI

For a hosted LiveLabs reservation, use the assigned launch URL after the readiness check passes. Hosted first boot prepares the enabled ADB, catalog, streaming, CDC, Iceberg, and Data Transforms integrations. The steps below describe the standalone OCI Resource Manager path. See the [deployment guide](../_deploy/ll-asterion-racing/README.md) for image/release verification and reservation settings.


## Introduction

Deploy the Asterion host release on Oracle Linux, connect it to an Autonomous Database, and verify the service endpoints used by the workshop. A workshop administrator performs these steps before attendees begin.

Estimated Time: **60 to 90 minutes**, depending on the base image and available services.

### Objectives

- Prepare the host release and the ADB access required by first boot.
- Start the runtime on a workshop VM and verify the Oracle integrations.
- Review startup logs and identify resources created for the workshop.

## Task 1 Prepare the release artifacts

<!-- SCREENSHOT REQUIRED
File: images/task-1-release-artifacts.png
Capture: OCI Object Storage showing the Asterion host ZIP object and its size, with pre-authenticated URLs and credentials excluded.
-->

1. Follow the [deployment guide](../_deploy/ll-asterion-racing/README.md) to build the host ZIP and record its checksum.
2. Stage the release object in an authorized OCI Object Storage bucket and prepare its read-only release URL.
3. Make the signed URL available to the workshop VM through the OCI instance metadata key release_zip_url. Stage the GGSA and Gravitino archives separately on the build host.

## Task 2 Create or open the Resource Manager stack

<!-- SCREENSHOT REQUIRED
File: images/task-2-configure-oci-host.png
Capture: OCI Console showing the assigned Autonomous Database and the workshop compute instance in their compartment, with credentials excluded.
-->

1. In the OCI Console, open **Resource Manager → Stacks**. Create a stack from the Asterion Terraform directory or its ZIP. [Terraform stack](../_deploy/ll-asterion-racing/terraform/main.tf)
2. Enter the assigned compartment, availability domain, subnet, security groups and Oracle Linux base image. Supply the release URL, Vault runtime secret OCID, ADB version and protected database configuration.
3. Verify that the base image has the Asterion release service and the build dependencies. Enable an instance principal with access to the scoped Vault secret and ADB wallet generation.
4. Run **Plan** and review the ADB and compute resources. Apply after the deployment owner approves the plan. Record the private application endpoint from the outputs. Use the authorized route to reach it.

## Task 3 Monitor initialization

<!-- SCREENSHOT REQUIRED
File: images/task-3-monitor-initialization.png
Capture: The systemd status for the Asterion release, ADB load and Podman units after successful startup, with any sensitive log data excluded.
-->

1. Inspect the release service and the user ADB load unit. Verify the host payload was installed before the database initialization started.
2. Check the app and Private AI health checks. Confirm the GGSA, CDC and Iceberg services selected for this deployment are healthy.
3. Complete the configured AI, data transforms, and GoldenGate preparation steps from the deployment guide before giving attendees access.

## Task 4 Verify the attendee experience

<!-- SCREENSHOT REQUIRED
File: images/task-4-verify-asterion.png
Capture: The Operations Dashboard with seeded racing metrics and the Asterion application URL visible without any authentication details.
-->

1. Open the workshop endpoint and go to **Serve Data → Operations Dashboard**.
2. Confirm both cars and all three cooling designs appear. Open Design B and check its specification, capacity, and JSON Duality document.
3. Exercise one event through each enabled pipeline. Check that the source event ID reaches the intended Bronze target and the app's serving view.
4. Run the prepared Data Transforms mapping and publication job. Check Silver output and Gold catalog registration.

## Task 5 Diagnose a failed bootstrap

1. Review the release service journal. Check that the host ZIP is reachable from the VM and contains the required init and app files.
2. Check the ADB load journal for wallet and schema access errors. Confirm the host mount, connect alias, grants and embedding model are configured.
3. Inspect individual Compose service logs when only one capability is blocked. Use the actual job or event ID to trace an ingestion or publication failure.

## Task 6 Clean up the workshop resources

1. Record which resources belong to the workshop. Preserve any shared databases, networks, buckets or images.
2. Stop workshop services before removing the VM. If the workshop host came from a Resource Manager stack, follow the authorized stack cleanup procedure and review the planned resources before applying it.
3. Remove or revoke the release URL and workshop credentials according to the environment owner’s procedure.

## Conclusion

The host release, ADB schema and Oracle service integrations provide a consistent baseline for independent attendee activities.
