
# Transform Iceberg Data

## Introduction

**Asterion Racing** stores raw race telemetry in an **Apache Iceberg** table. In the AI Lakehouse medallion process, this table serves as the **Bronze** layer and preserves the original engineering measurements.

Engineers need this telemetry in a curated Oracle table that can support engineering analysis, reusable views, and subsequent data products.

**Oracle Data Transforms** provides a prepared workflow that reads the Iceberg-backed telemetry and loads the observation into a separate Oracle AI Database table.

The workflow uses a SQL `MERGE` operation to match observations by engineering case, car identifier, and lap number. The Bronze source remains unchanged.

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Inspect race telemetry stored in Apache Iceberg.
- Review a prepared Oracle Data Transforms workflow.
- Understand the source-to-target mapping and merge condition.
- Run the prepared telemetry transformation.
- Verify that the curated Oracle table preserves the original engineering measurements.

## Task 1: Open and sign in to Data Transforms

![Asterion screenshot placeholder: Sidebar navigation showing Process and Transform Iceberg Data](images/task-1-open-transform-iceberg-data.png)

Open **Transform Iceberg Data**:

1. In the left sidebar, expand **Process**.
2. Select **Transform Iceberg Data**.
3. Confirm that the page title is **Transform Iceberg Data**.
4. Review the **Login information** panel.
5. Click **Open Data Transforms**.

![Asterion screenshot placeholder: Transform Iceberg Data page showing login information and Open Data Transforms](images/task-1-data-transforms-access.png)

6. Sign in using the displayed `PG` username and password.
7. Click **Connect**.

Keep the LiveStack tab open so that you can return to the exercise page when needed.

## Task 2: Inspect the Bronze telemetry source

Before running the transformation, review the original telemetry observation.

1. Return to the LiveStack page.
2. Click **Open SQL worksheet to inspect AIEL_PUMP_SOURCE**.
3. If prompted, sign in using the same database credentials.

![Asterion screenshot placeholder: SQL worksheet for inspecting the Iceberg telemetry source](images/task-2-open-sql-worksheet.png)

4. Run the following query:

    ```sql
    SELECT case_id,
           car_id,
           lap_no,
           pump_temp_c,
           limit_c,
           pressure_bar,
           flow_lph
    FROM pg.aiel_telemetry_iceberg
    WHERE case_id = 'ASTERION-R1'
      AND car_id = '01'
      AND lap_no = 46;
    ```

![Asterion screenshot placeholder: Original Iceberg telemetry observation for car 01 on lap 46](images/task-2-bronze-telemetry-observation.png)

5. Review the car identifier, lap number, temperature, operating limit, pressure, and flow.
6. Run the following query to compare the source and target row counts:

    ```sql
    SELECT 'Bronze' AS stage, COUNT(*) AS matching_rows
    FROM pg.aiel_telemetry_iceberg
    WHERE case_id = 'ASTERION-R1'
      AND car_id = '01'
      AND lap_no = 46
    UNION ALL
    SELECT 'Curated', COUNT(*)
    FROM pg.aiel_pump_source
    WHERE case_id = 'ASTERION-R1'
      AND car_id = '01'
      AND lap_no = 46;
    ```

![Asterion screenshot placeholder: Bronze and curated telemetry row counts before transformation](images/task-2-telemetry-baseline.png)

In a freshly prepared environment, the Bronze source contains one matching observation and the curated target is expected to contain none.

**Note:** If the workflow has already been executed, the curated table may contain the observation.

## Task 3: Open the prepared telemetry workflow

The environment already contains the project and workflow for this scene. You do not need to create them manually.

1. Return to Oracle Data Transforms.
2. From the Data Transforms home page, open **Projects**.
3. Open the project named `peakgear_medallion`.

![Asterion screenshot placeholder: Data Transforms Projects page showing peakgear_medallion](images/task-3-open-medallion-project.png)

4. Locate `DefaultFolder` and open the prepared workflow:

    ```text
    wf_f1_pump_telemetry
    ```

![Asterion screenshot placeholder: Prepared wf_f1_pump_telemetry workflow](images/task-3-open-telemetry-workflow.png)

5. Locate the SQL step named **Load fuel-pump observation**.

**Note:** Asterion retains the original project naming used by the prepared Data Transforms environment.

## Task 4: Inspect the transformation

Review the prepared SQL step before running the workflow.

1. Open **Load fuel-pump observation**.
2. Review the source and target configuration:

    | Configuration | Value |
    | --- | --- |
    | Bronze Iceberg table | `bronze.telemetry` |
    | Registered Oracle source | `PG.AIEL_TELEMETRY_ICEBERG` |
    | Curated Oracle target | `PG.AIEL_PUMP_SOURCE` |
    | Loading operation | `MERGE` |

![Asterion screenshot placeholder: SQL workflow step showing the Iceberg source and curated Oracle target](images/task-4-source-and-target.png)

3. Locate the merge condition.
4. Confirm that the workflow matches observations using the following fields:

    ```text
    CASE_ID
    CAR_ID
    LAP_NO
    ```

![Asterion screenshot placeholder: SQL MERGE condition using case, car, and lap identifiers](images/task-4-telemetry-merge-condition.png)

5. Review the measurement columns carried from the source to the target:

    | Column | Measurement |
    | --- | --- |
    | `PUMP_TEMP_C` | Fuel-pump temperature in degrees Celsius |
    | `LIMIT_C` | Operating temperature limit in degrees Celsius |
    | `PRESSURE_BAR` | Fuel pressure in bar |
    | `FLOW_LPH` | Fuel flow in litres per hour |

The workflow inserts an observation when its key does not exist in the target. If the key already exists, it updates the measurement values.

The original Iceberg observation remains unchanged.

**Note:** The supplied telemetry already uses the required measurement units. This workflow preserves those values rather than converting them. The car identifier remains text so that `01` retains its leading zero.

## Task 5: Run the prepared telemetry workflow

Run the prepared transformation:

1. Return to the `wf_f1_pump_telemetry` workflow.
2. Select the workflow for execution.
3. Start the workflow.

![Asterion screenshot placeholder: Prepared telemetry workflow ready for execution](images/task-5-run-telemetry-workflow.png)

4. Open the workflow execution details.
5. Monitor the execution status.
6. Confirm that the workflow and SQL step complete without errors.

![Asterion screenshot placeholder: Completed telemetry workflow execution](images/task-5-telemetry-workflow-completed.png)

**Note:** A SQL step may report zero processed rows even when its `MERGE` operation has completed successfully. Verify the actual target data in the next task.

## Task 6: Verify the transformed output

Return to the SQL worksheet to verify the curated telemetry.

1. Run the following query:

    ```sql
    SELECT case_id,
           car_id,
           lap_no,
           pump_temp_c,
           limit_c,
           pressure_bar,
           flow_lph
    FROM pg.aiel_pump_source
    WHERE case_id = 'ASTERION-R1'
      AND car_id = '01'
      AND lap_no = 46;
    ```

2. Compare the result with the original Iceberg observation from Task 2.

    | Measurement | Expected result |
    | --- | --- |
    | Case ID | ASTERION-R1 |
    | Car ID | 01 |
    | Lap | 46 |
    | Pump temperature | 138 °C |
    | Operating limit | 125 °C |
    | Pressure | 3.2 bar |
    | Flow | 74 L/h |

![Asterion screenshot placeholder: Curated Oracle telemetry showing the preserved engineering measurements](images/task-6-verify-curated-telemetry.png)

3. Verify the matching row counts:

    ```sql
    SELECT 'Bronze' AS stage, COUNT(*) AS matching_rows
    FROM pg.aiel_telemetry_iceberg
    WHERE case_id = 'ASTERION-R1'
      AND car_id = '01'
      AND lap_no = 46
    UNION ALL
    SELECT 'Curated', COUNT(*)
    FROM pg.aiel_pump_source
    WHERE case_id = 'ASTERION-R1'
      AND car_id = '01'
      AND lap_no = 46;
    ```

4. Confirm that both the Bronze source and curated target contain one matching observation.

![Asterion screenshot placeholder: Matching Bronze and curated telemetry row counts](images/task-6-verify-telemetry-row-counts.png)

The workflow preserves the original engineering measurements and makes them available in a curated Oracle table.

Unlike an append-only load, repeating this workflow with the same source observation updates the existing target record rather than inserting another row with the same key.

The curated `AIEL_PUMP_SOURCE` table is now ready for use in **Data Catalog and AI Table Explain**.

## Conclusion: Business Outcome

Asterion Racing can process telemetry stored in Apache Iceberg and make it available in a curated Oracle AI Database table without modifying the original Bronze data.

Oracle Data Transforms provides a repeatable workflow that preserves engineering identifiers, measurement units, and recorded values.

The keyed merge prevents repeated execution from creating duplicate observations for the same case, car, and lap.

For Asterion, the curated telemetry provides a consistent data foundation for engineering analysis, reusable views, and subsequent data products.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
