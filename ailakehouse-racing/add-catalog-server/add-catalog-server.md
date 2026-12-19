# Add an Iceberg Catalog Server

## Introduction

Register the Gravitino REST catalog in Data Transforms and verify its Bronze data.

Gravitino exposes the Iceberg REST interface while OCI Object Storage holds the table’s data and metadata. Data Transforms uses the catalog connection to discover and resolve the Iceberg datastore.

Estimated Time: **12 minutes**

### Objectives

- Review connection values
- Open Data Transforms
- Test and save
- Verify the connection

## Prerequisites

Start the Iceberg Compose profile and seed bronze.cooling_design_raw. Provide a catalog URL reachable from Data Transforms. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

## Task 1 Review connection values

<!-- SCREENSHOT REQUIRED
File: images/task-1-review-connection-values.png
Capture: The Asterion catalog page showing the REST URL and the Bronze namespace.
-->

1. In **Process**, open **Add Iceberg Catalog Server**.
2. Copy the catalog URL ending in /iceberg.
3. Check that the Bronze namespace lists cooling_design_raw.

## Task 2 Open Data Transforms

<!-- SCREENSHOT REQUIRED
File: images/task-2-open-data-transforms.png
Capture: The Apache Iceberg connection form with private inputs excluded.
-->

1. Open and sign in to Data Transforms.
2. Open the connection workspace and create an **Apache Iceberg** connection.

## Task 3 Test and save

<!-- SCREENSHOT REQUIRED
File: images/task-3-test-and-save.png
Capture: The saved Asterion Iceberg connection after a successful connection test.
-->

1. Name it **Asterion Iceberg**, enter the REST URL and use the workshop’s catalog authentication.
2. Test the connection before saving.

## Task 4 Verify the connection

<!-- SCREENSHOT REQUIRED
File: images/task-4-verify-the-connection.png
Capture: The Bronze datastore showing cooling_design_raw and its columns.
-->

1. Open its datastores and inspect bronze.cooling_design_raw.
2. Verify the design identifier, mass and evidence columns.

## Conclusion and Business Outcome

The data team can register the shared catalog once and use it to find raw and published engineering tables.
