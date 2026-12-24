# Take It Home (OCI): Deploy Asterion Racing on OCI

This optional lab is for a standalone tenancy. Hosted F1 attendees use the assigned LiveLabs reservation.

Use the deployment procedure for your approved package. The [original Gen2 Resource Manager guide](../../ailakehouse/deploy-livestack-terraform/deploy-livestack-terraform.md) covers **Deploy to Oracle Cloud**, the stack variable form, trusted network access, runtime credentials, Apply, first-boot diagnostics and Destroy. Its published package deploys PeakGear. The host-release steps below describe the Asterion packaging path documented for this workshop; confirm the approved release and stack with the deployment owner before use.

Estimated time: **60 to 90 minutes** for provisioning. Foundation application rehearsal is a separate step.

## Task 1 Prepare the release artifacts

<!-- PENDING REHEARSAL SCREENSHOT
File: images/task-1-release-artifacts.png
Capture: OCI Object Storage showing the Asterion host ZIP object and its size, with pre-authenticated URLs and credentials excluded.
-->

1. Follow the [deployment guide](../_deploy/ll-asterion-racing/README.md) to build the host ZIP and record its checksum.
2. Stage the release object in an authorized OCI Object Storage bucket and prepare its read-only release URL.
3. Make the signed URL available to the workshop VM through the OCI instance metadata key release_zip_url. Stage the GGSA and Gravitino archives separately on the build host.

## Task 2 Create or open the Resource Manager stack

<!-- PENDING REHEARSAL SCREENSHOT
File: images/task-2-configure-oci-host.png
Capture: OCI Console showing the assigned Autonomous Database and the workshop compute instance in their compartment, with credentials excluded.
-->

1. In the OCI Console, open **Resource Manager → Stacks**. Use the Asterion stack source or ZIP supplied by the deployment owner for the approved release. Confirm that source is available before starting the standalone deployment.
2. Enter the assigned compartment, availability domain, subnet, security groups and Oracle Linux base image. Supply the release URL, Vault runtime secret OCID, ADB version and protected database configuration.
3. Verify that the base image has the Asterion release service and the build dependencies. Enable an instance principal with access to the scoped Vault secret and ADB wallet generation.
4. Run **Plan** and review the ADB and compute resources. Apply after the deployment owner approves the plan. Record the private application endpoint from the outputs. Use the authorized route to reach it.

## Task 3 Monitor initialization

<!-- PENDING REHEARSAL SCREENSHOT
File: images/task-3-monitor-initialization.png
Capture: The systemd status for the Asterion release, ADB load and Podman units after successful startup, with any sensitive log data excluded.
-->

1. Inspect the release service and the user ADB load unit. Verify the host payload was installed before the database initialization started.
2. Check the app and Private AI health checks. Confirm the GGSA, CDC and Iceberg services selected for this deployment are healthy.
3. Complete the configured AI, data transforms, and GoldenGate preparation steps from the deployment guide before giving attendees access.

## Task 4 Verify deployment and Foundation access

1. Wait for the Resource Manager Apply job to report **Succeeded**. Review stack outputs and the bootstrap readiness result. From the authorized network, open the configured application health and application endpoints and check the declared service connections.
2. Use the [LiveStack Configuration guide](?lab=livestack-configuration) to rehearse F1 in an assigned test schema. Verify the lap-46 view as its owner and reopen the checkpoint containing the owner and view name. Confirm the external catalog reference for the F2 handoff.

**Pending Foundation validation.** Confirm Asterion release packaging, stack inputs and output labels, first-boot service names, service assignments and live handoffs with the approved deployment. Capture application screenshots only after rehearsal.

## Task 5 Diagnose a failed bootstrap

1. Use the first-boot status, bootstrap and installer diagnostic commands supplied in the stack outputs where available. Review the release service journal. Check that the host ZIP is reachable from the VM and contains the required init and app files.
2. Check the ADB load journal for wallet and schema access errors. Confirm the host mount, connect alias, grants and embedding model are configured.
3. Inspect individual Compose service logs when only one capability is blocked. Use the actual job or event ID to trace an ingestion or publication failure.

## Task 6 Clean up the workshop resources

1. Record which resources belong to the workshop. Preserve any shared databases, networks, buckets or images.
2. Stop workshop services before removing the VM. If the workshop host came from a Resource Manager stack, review the planned removals, run the authorized **Destroy** job, wait for **Succeeded**, and verify removal of the stack-owned resources.
3. Remove or revoke the release URL and workshop credentials according to the environment owner’s procedure.
