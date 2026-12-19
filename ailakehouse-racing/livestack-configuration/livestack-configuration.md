# LiveStack Configuration

## Introduction

Review the service setup and check the shared racing baseline.

The LiveStack configuration view reports service endpoints and the configured ADB schema. Each module separately verifies its database-backed readiness, such as the enabled AI profile or ability to list Iceberg tables.

Estimated Time: **8 minutes**

### Objectives

- Review service endpoints
- Verify the racing baseline
- Check optional services

## Prerequisites

Use the deployed Asterion workshop endpoint. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

## Task 1 Review service endpoints

<!-- SCREENSHOT REQUIRED
File: images/task-1-review-service-endpoints.png
Capture: LiveStack Configuration listing the configured endpoints with secrets excluded.
-->

1. Open **LiveStack Admin → LiveStack Configuration** and check the assigned ADB schema and configured service endpoints.
2. Open each required service to verify its workshop sign-in page.

## Task 2 Verify the racing baseline

<!-- SCREENSHOT REQUIRED
File: images/task-2-verify-the-racing-baseline.png
Capture: The dashboard baseline with both cars and all three designs.
-->

1. Open Operations Dashboard.
2. Confirm both cars and all three designs are present.
3. Open Design B and verify its evidence and pending physical tests.
4. If seed data is missing, a workshop maintainer can run the repeatable loader.

## Task 3 Check optional services

<!-- SCREENSHOT REQUIRED
File: images/task-3-check-optional-services.png
Capture: The selected service’s readiness view or successful dataset listing.
-->

1. Verify the Select AI profile and agent team in their workspaces.
2. Refresh the streaming and CDC Bronze views and inspect the Iceberg catalog when those services are configured.

## Task 4 Validate a dataset bundle

<!-- SCREENSHOT REQUIRED
File: images/task-4-validate-dataset-bundle.png
Capture: The dataset controls showing the validated ZIP counts and database readiness counts, with the operator token excluded.
-->

1. In the operator section, enter the assigned operator token and choose **Check database readiness**. Confirm the baseline race, telemetry, design and image-index counts.
2. Choose **Download dataset ZIP**. Inspect the manifest, telemetry file, and engineering documents on your workstation.
3. Select the downloaded ZIP and choose **Validate ZIP**. Compare the reported file counts with the database readiness output.
4. If your workshop lead has assigned an import exercise, choose **Import records** and monitor the dataset job through completion. Recheck the baseline. The standard import preserves records for keys that already exist.

## Conclusion and Business Outcome

A workshop maintainer can identify which service needs attention before attendees start a lab.
