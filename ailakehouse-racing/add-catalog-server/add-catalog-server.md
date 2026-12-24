# Explore an Apache Iceberg Catalog Server

## Introduction

**Asterion Racing** stores engineering and operational data in the **AI Lakehouse**. A shared catalog allows compatible data tools to discover and work with the same Iceberg tables.

**Apache Iceberg** is an open table format for analytical data stored in object storage. It manages table metadata separately from the data files and supports transactional updates, schema evolution, partition evolution, and table snapshots.

An Apache Iceberg catalog provides a common way for data tools to discover table metadata without independently managing the underlying storage locations.

In this scene, you will use **Oracle Data Transforms** to review a prepared Iceberg REST catalog connection and explore the metadata for Asterion's race telemetry table.

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Review a prepared Apache Iceberg catalog connection.
- Understand the REST catalog connection settings.
- Discover available Iceberg namespaces and tables.
- Inspect the metadata and schema of a race telemetry table.
- See how a shared catalog supports data interoperability.

## Task 1: Open the Iceberg catalog workflow

![Asterion screenshot placeholder: Sidebar navigation showing Process and Load Data to Iceberg Catalog Server](images/task-1-open-iceberg-catalog.png)

Open the Iceberg catalog workflow:

1. In the left sidebar, expand **Process**.
2. Select **Load Data to Iceberg Catalog Server**.
3. Confirm that the page title is **Load Data to Iceberg Catalog Server**.

![Asterion screenshot placeholder: Iceberg workflow showing login information and Open Data Transforms](images/task-1-iceberg-catalog-page.png)

Asterion provides a prepared Iceberg catalog connection that can be reused by Data Transforms.

In this exercise, you will explore the connection and its catalog contents without publishing or modifying data.

## Task 2: Open and sign in to Data Transforms

1. Review the **Login information** on the LiveStack page.
2. Click **Open Data Transforms**.
3. Sign in using the displayed `PG` username and password.
4. Click **Connect**.

![Asterion screenshot placeholder: Oracle Data Transforms sign-in page](images/task-2-data-transforms-login.png)

## Task 3: Review the Apache Iceberg catalog connection

1. From the Data Transforms home page, open **Connections**.
2. Locate the prepared connection named `pg-iceberg`.
3. Open the connection and review its configuration.

![Asterion screenshot placeholder: Data Transforms Connections page showing pg-iceberg](images/task-3-iceberg-connection-list.png)

Review the following connection settings:

| Data Transforms setting | Value |
| --- | --- |
| Connection Name | `pg-iceberg` |
| Technology | Apache Iceberg |
| Catalog provider | Generic Rest Catalog |
| Catalog name | `default` |
| REST URL | Configured Iceberg REST catalog URL |
| Authentication | None |
| Storage | OCI Object Storage |
| OCI Region | Configured deployment region |

![Asterion screenshot placeholder: Apache Iceberg REST catalog connection settings](images/task-3-iceberg-connection-settings.png)

The REST URL identifies the catalog service. The storage settings provide access to the underlying Iceberg table files in OCI Object Storage.

**Note:** Catalog authentication and object storage authentication are separate. The catalog connection is already configured with the required storage credentials.

4. Record the REST URL for use in the next task.
5. Click **Test Connection**.
6. Confirm that Data Transforms reports a successful connection.

![Asterion screenshot placeholder: Successful Apache Iceberg catalog connection test](images/task-3-test-iceberg-connection.png)

Do not modify the prepared connection settings.

## Task 4: Explore the Iceberg catalog contents

The Iceberg REST catalog provides endpoints for discovering namespaces, tables, and table metadata.

### List the available namespaces

1. Open a new browser tab.
2. Append the following path to the REST URL recorded in Task 3:

    ```text
    /v1/namespaces
    ```

3. Open the resulting URL.
4. Confirm that the response includes the `bronze` namespace.

![Asterion screenshot placeholder: Iceberg REST catalog namespace response](images/task-4-list-namespaces.png)

### List the Bronze tables

1. Append the following path to the original REST URL:

    ```text
    /v1/namespaces/bronze/tables
    ```

2. Open the resulting URL.
3. Locate the following tables in the response:

    - `product_master_raw`
    - `telemetry`

![Asterion screenshot placeholder: Iceberg Bronze namespace showing component master and telemetry tables](images/task-4-list-bronze-tables.png)

The Bronze namespace contains source-shaped datasets that can be discovered and used by compatible data tools.

**Note:** The configured REST URL already includes the `/iceberg` path. Do not add it again when constructing the request URLs.

## Task 5: Inspect the race telemetry table metadata

Asterion's race telemetry dataset contains car identifiers, lap numbers, and fuel-pump measurements used in engineering analysis.

1. Append the following path to the original REST URL:

    ```text
    /v1/namespaces/bronze/tables/telemetry
    ```

2. Open the resulting URL.
3. Review the metadata returned for the `bronze.telemetry` table.
4. Locate the table schema and confirm that it contains the following fields:

    | Field | Description |
    | --- | --- |
    | `case_id` | Engineering investigation identifier |
    | `car_id` | Race car identifier |
    | `lap_no` | Lap number |
    | `pump_temp_c` | Fuel-pump temperature in degrees Celsius |
    | `limit_c` | Operating temperature limit in degrees Celsius |
    | `pressure_bar` | Fuel pressure in bar |
    | `flow_lph` | Fuel flow in liters per hour |

![Asterion screenshot placeholder: Iceberg telemetry table metadata showing the table schema](images/task-5-telemetry-table-metadata.png)

5. Review the available table metadata, including the table identifier, schema, and snapshot information.

The metadata describes the structure and state of the Iceberg table. Reading the metadata does not retrieve individual telemetry measurements.

**Note:** Catalog responses may contain storage configuration or temporary credentials. Do not copy or share the complete metadata response.

## Conclusion: Business Outcome

The Apache Iceberg catalog gives Asterion Racing a shared way to discover engineering and operational datasets stored in the AI Lakehouse.

Oracle Data Transforms can use the REST catalog to discover Iceberg tables and access their underlying data through the configured storage connection.

For Asterion, this makes datasets such as component master records and race telemetry discoverable across compatible data tools without requiring each tool to maintain separate table definitions.

The same catalog can support subsequent transformation, publication, and engineering analysis workflows.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
