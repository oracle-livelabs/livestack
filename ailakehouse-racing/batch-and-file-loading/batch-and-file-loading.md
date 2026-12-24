
# Batch and File Loading Ingest

## Introduction

**Asterion Racing** receives engineering, procurement, and operational data from multiple source systems. Some data arrives continuously, while other data arrives in files, such as component master extracts and inventory snapshots.

Without a repeatable file-loading process, component records can become inconsistent across engineering, procurement, and logistics systems.

This scene loads a component master file into the **Bronze** layer before the data is cleaned or transformed. Bronze preserves source records so that subsequent processing remains traceable.

The example uses `product_master_raw.csv`. It contains component identifiers, descriptions, categories, prices, costs, weights, and other attributes used in procurement and inventory planning.

**Oracle Database Actions Data Studio** provides the **Data Load** workflow. It reads the component master CSV from **OCI Object Storage** and loads it into an Oracle AI Database table in the Bronze layer.

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Load a component master file into the Bronze layer.
- Review the source file and loading settings.
- Verify the loaded records using SQL.
- Identify component identifiers that require standardization.
- See how batch data supports subsequent Silver and Gold processing.

## Task 1: Open the Batch & File Loading demo

![Asterion screenshot placeholder: Sidebar navigation showing Ingest and Batch & File Loading](images/task-1-open-batch-file-loading.png)

Open the **Batch & File Loading** demo:

1. In the left sidebar, expand **Ingest**.
2. Select **Batch & File Loading (Data Studio)**.
3. Confirm that the page displays **Load Bronze data with Data Studio**.

![Asterion screenshot placeholder: Batch and File Loading page showing login information, Object Storage URL, and Open Data Studio](images/task-1-bronze-load-page.png)

The page provides the database login information and the OCI Object Storage URL required for the file load.

## Task 2: Open Data Studio

Open **Data Studio** from the LiveStack page:

1. Click **Open Data Studio**.
2. Sign in to Database Actions with the displayed `PG` username and password.
3. Open **Data Studio** and select **Data Load**.
4. Click the **Load Data** tile to start a new loading job.

![Asterion screenshot placeholder: Database Actions Data Studio showing the Load Data tile](images/task-2-open-data-load.png)

Keep the LiveStack page open so that you can return to it to copy the Object Storage URL.

## Task 3: Locate the component master file

1. In Data Load, select **Cloud Store**.
2. Return to the LiveStack page and click **Copy URL**.
3. Paste the Object Storage URL into the public URL field in Data Studio.
4. Press **Enter** to list the available Bronze files.

![Asterion screenshot placeholder: Cloud Store public URL and available Bronze files](images/task-3-object-storage-files.png)

5. Locate `product_master_raw.csv`.
6. Double-click the file, or drag it into the loading job panel.

![Asterion screenshot placeholder: Component master CSV added to the loading job](images/task-3-select-component-master-file.png)

**Note:** The Object Storage URL is a pre-authenticated request (PAR). The **No Credential Found** banner is expected when using this public URL workflow.

## Task 4: Review the load settings and preview the data

1. Confirm that the loading job shows `product_master_raw.csv`.
2. Click **Review Settings**.
3. Review the following settings:

    | Setting | Value |
    | --- | --- |
    | Destination schema | `PG` |
    | Table Name | `PRODUCT_MASTER_RAW` |
    | Column header row | Checked |
    | Field delimiter | Comma |

![Asterion screenshot placeholder: Review Settings showing the target table and CSV settings](images/task-4-review-target-table.png)

4. Select **Preview**.
5. Confirm that the file contains 14 columns, including:

    - `RAW_SKU`
    - `PRODUCT_NAME`
    - `CATEGORY`
    - `LIST_PRICE`
    - `COST`
    - `WEIGHT_KG`
    - `RECORD_STATUS`

6. Review the component records and confirm that the fields are separated correctly.

![Asterion screenshot placeholder: Component master CSV preview showing component identifiers, descriptions, costs, and weights](images/task-4-preview-component-master.png)

**Note:** Some component identifiers may contain differences in capitalization or whitespace. Preserve these source values in Bronze. They can be standardized during Silver processing.

If `PRODUCT_MASTER_RAW` already exists, review the loading action before continuing. To avoid modifying existing data, use a temporary table name such as `PRODUCT_MASTER_RAW_DEMO`.

7. Close the settings dialog.

## Task 5: Start the file load

1. Confirm that the loading job shows `product_master_raw.csv`.
2. Click **Start**.

![Asterion screenshot placeholder: Component master loading job showing the Start button](images/task-5-start-load.png)

3. Wait for Database Actions to complete the load.
4. Review the loading results and confirm that the records were loaded successfully.

![Asterion screenshot placeholder: Completed component master load showing loading results](images/task-5-load-results.png)

The supplied component master file contains **91 data rows**.

**Note:** Before repeating a load, review the destination table and loading action. Appending the same file again can introduce duplicate records.

## Task 6: Verify the loaded Bronze table

1. Return to the Database Actions Launchpad.
2. Open **Development**.
3. Select **SQL**.
4. Click **Open**.

![Asterion screenshot placeholder: Database Actions Launchpad showing the SQL Worksheet](images/task-6-open-sql-worksheet.png)

5. Run the following SQL statement:

    ```sql
    SELECT COUNT(*) AS loaded_rows,
           COUNT(DISTINCT UPPER(TRIM(raw_sku))) AS normalized_skus
    FROM product_master_raw;
    ```

    If you used a temporary table name, replace `PRODUCT_MASTER_RAW` with `PRODUCT_MASTER_RAW_DEMO`.

6. Review the results.

    | Measurement | Expected result |
    | --- | ---: |
    | Loaded rows | 91 |
    | Distinct normalized SKUs | 88 |

![Asterion screenshot placeholder: SQL Worksheet showing 91 loaded rows and 88 normalized SKUs](images/task-6-verify-bronze-records.png)

The difference between the two counts shows why component identifiers need to be standardized before the data is used in subsequent processing.

The query calculates the normalized SKU count without modifying the original Bronze records.

**Note:** The expected counts apply to one complete load of the supplied file into an empty table. Results may differ if the data has been refreshed or the file has been loaded more than once.

## Conclusion: Business Outcome

Batch and file loading gives Asterion Racing a controlled way to bring source files into the AI Lakehouse.

The component master CSV is the Bronze starting point. It preserves the original component records before standardization and validation.

Silver processing can standardize component identifiers, identify duplicate records, and validate component attributes. Gold data products can then support procurement planning, component availability analysis, inventory management, and engineering decisions.

For Asterion, batch data follows the same lakehouse process as streaming and change data capture, from source ingestion to operational use.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
