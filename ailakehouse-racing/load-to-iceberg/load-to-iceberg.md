
# Publish Prepared Data to Iceberg

## Introduction

**Asterion Racing** has prepared engineering telemetry in an Oracle AI Database table. Other engineering and analytical tools may need access to the same curated data without connecting directly to Oracle.

**Oracle Data Transforms** provides a prepared data load that publishes Oracle data as **Apache Iceberg** tables through a shared Iceberg catalog.

In this scene, you will publish curated fuel-pump telemetry from `PG.AIEL_PUMP_SOURCE` to the Gold namespace of the Iceberg catalog.

The prepared load uses **Iceberg incremental load** with an append action. The Oracle source data remains unchanged.

Estimated Time: **10 minutes**

### Prerequisites

**Important:** Complete **Transform Iceberg Data** before starting this exercise.

### Objectives

In this scene, you will:

- Review a prepared Oracle Data Transforms data load.
- Inspect the Oracle source and Apache Iceberg target configuration.
- Publish curated engineering telemetry to the Gold namespace.
- Inspect the published Iceberg table metadata.
- Verify that the published data preserves the original engineering measurements.

## Task 1: Open and sign in to Data Transforms

![Asterion screenshot placeholder: Sidebar navigation showing Process and Load Data to Iceberg Catalog Server](images/task-1-open-load-to-iceberg.png)

Open the Iceberg publication exercise:

1. In the left sidebar, expand **Process**.
2. Select **Load Data to Iceberg Catalog Server**.
3. Confirm that the page title is **Load Data to Iceberg Catalog Server**.
4. Review the **Login information** panel.
5. Click **Open Data Transforms**.
6. Sign in using the displayed `PG` username and password.
7. Click **Connect**.

![Asterion screenshot placeholder: Oracle Data Transforms access and login](images/task-1-data-transforms-access.png)

Keep the LiveStack tab open so that you can return to the exercise page when needed.

## Task 2: Open the preconfigured data load

The environment already contains the project, connections, schemas, and data load for this exercise.

1. From the Data Transforms home page, open **Projects**.
2. Open the project named `peakgear`.

![Asterion screenshot placeholder: Data Transforms Projects page showing the peakgear project](images/task-2-open-peakgear-project.png)

3. In the project resources, open **Data Loads**.
4. Open the data load named `dataLoad`.

![Asterion screenshot placeholder: Prepared dataLoad in Oracle Data Transforms](images/task-2-open-prepared-data-load.png)

**Note:** Asterion retains the original project and data load names used by the prepared environment.

## Task 3: Inspect the source and target configuration

Review the data load configuration before starting it.

| Setting | Configuration |
| --- | --- |
| Project | `peakgear` |
| Data load | `dataLoad` |
| Source technology | Oracle |
| Source schema | `PG` |
| Engineering source table | `AIEL_PUMP_SOURCE` |
| Additional source table | `GOLD_PRODUCTS` |
| Target connection | `pg-iceberg` |
| Target technology | Apache Iceberg |
| Target namespace | `gold` |
| Load mode | Iceberg incremental |
| Target preload action | Append |

![Asterion screenshot placeholder: Data load configuration showing Oracle sources and Iceberg Gold target](images/task-3-review-publication-configuration.png)

1. Confirm that the source connection uses the Oracle `PG` schema.
2. Confirm that `AIEL_PUMP_SOURCE` is included in the source tables.
3. Review the additional `GOLD_PRODUCTS` source mapping.
4. Confirm that the target connection is `pg-iceberg`.
5. Confirm that the target namespace is `gold`.
6. Confirm that the target preload action is **Append**.
7. Review the configured target table identifiers.

The `AIEL_PUMP_SOURCE` table contains the curated engineering telemetry produced in the **Transform Iceberg Data** exercise.

The additional `GOLD_PRODUCTS` mapping publishes prepared component data when that source contains records.

**Important:** If `AIEL_PUMP_SOURCE` is missing from the prepared load, do not continue with a product-only publication. The telemetry mapping is required for this exercise.

## Task 4: Validate and run the data load

Run the prepared data load:

1. Validate the data load.
2. Confirm that no validation errors are reported.
3. Click **Start** to run `dataLoad`.

![Asterion screenshot placeholder: Prepared Iceberg data load ready for execution](images/task-4-start-publication-load.png)

4. Open the displayed job.
5. Monitor the execution status.
6. Confirm that the data load completes successfully.

![Asterion screenshot placeholder: Completed Oracle Data Transforms Iceberg publication job](images/task-4-publication-job-completed.png)

The data load publishes Oracle source records into the Iceberg Gold namespace.

**Note:** The target uses an append action. Run the load once. Repeating the load can append additional copies of source records.

## Task 5: Verify the published Iceberg table metadata

The Iceberg REST catalog provides endpoints for discovering published tables and inspecting their metadata.

1. In Data Transforms, open **Connections**.
2. Locate the prepared `pg-iceberg` connection.
3. Review and record its configured REST URL.

![Asterion screenshot placeholder: Prepared Iceberg connection showing the REST catalog URL](images/task-5-iceberg-rest-connection.png)

4. Open a new browser tab.
5. Append the following path to the configured REST URL:

    ```text
    /v1/namespaces/gold/tables
    ```

6. Open the resulting URL.
7. Locate the published telemetry table in the Gold table listing.

![Asterion screenshot placeholder: Iceberg Gold namespace showing published table identifiers](images/task-5-gold-table-list.png)

8. Append the telemetry table identifier returned by the listing to the URL.

    For example, if the table identifier is `AIEL_PUMP_SOURCE`, use:

    ```text
    /v1/namespaces/gold/tables/AIEL_PUMP_SOURCE
    ```

9. Open the resulting URL and review the table metadata.

![Asterion screenshot placeholder: Published Gold telemetry table metadata](images/task-5-gold-telemetry-metadata.png)

10. Review the following metadata:

    - Table identifier
    - Table schema
    - Iceberg format version
    - Current snapshot identifier
    - Available record and file counts

11. Confirm that the schema preserves the telemetry identifiers and measurement columns.

**Note:** The configured REST URL already includes the `/iceberg` path. Use the exact table identifier returned by the catalog, including its capitalization.

Catalog metadata confirms the identity and structure of the published table. It does not verify individual measurement values.

Do not copy or share complete catalog responses because they may contain sensitive storage configuration or temporary credentials.

## Task 6: Verify the published engineering observation

Read the published telemetry table using the available Iceberg datastore.

1. Locate the Gold telemetry table identified in Task 5.
2. Inspect the published data for the following observation:

    | Identifier | Value |
    | --- | --- |
    | Case ID | ASTERION-R1 |
    | Car ID | 01 |
    | Lap number | 46 |

3. Compare the published measurements with the curated Oracle source.

    | Measurement | Expected value |
    | --- | --- |
    | Pump temperature | 138 °C |
    | Operating limit | 125 °C |
    | Pressure | 3.2 bar |
    | Flow | 74 L/h |

![Asterion screenshot placeholder: Published Gold telemetry observation showing preserved engineering measurements](images/task-6-verify-published-telemetry.png)

4. Confirm that the car identifier retains its leading zero.
5. Confirm that the pressure retains its fractional value of `3.2`.
6. Confirm that one matching observation exists if the target was empty before the publication.

**Important:** The published pressure column must support fractional values. A decimal type with zero scale cannot preserve the original pressure measurement of `3.2` bar.

The published Iceberg table should preserve the same engineering observation as the curated Oracle source.

## Conclusion: Business Outcome

Asterion Racing can publish curated Oracle data as Apache Iceberg tables using Oracle Data Transforms.

The publication makes prepared engineering telemetry discoverable through a shared Iceberg catalog while leaving the original Oracle source unchanged.

Compatible analytical tools can use the published data without requiring a separate copy of the original engineering dataset for each tool.

For Asterion, this provides a consistent data foundation for engineering analysis and interoperability across the AI Lakehouse.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
