
# Data Catalog and AI Table Explain

## Introduction

**Asterion Racing** engineers use race telemetry to investigate fuel-pump performance and evaluate engineering issues. **Catalog** helps engineers find and understand the data before using it for analysis.

In the Catalog stage of the **AI Lakehouse**, **Oracle Data Studio Catalog** provides a searchable inventory of database objects and their metadata.

**AI Table Explain** uses **AI Assist** to help users understand table contents and create reusable data objects with additional business meaning.

In this scene, you will explore curated fuel-pump telemetry and create a view that calculates how far the pump temperature is above or below its operating limit.

*Asterion video placeholder: Data Catalog and AI Table Explain.*

Estimated Time: **15 minutes**

### Prerequisites

**Important:** Complete **Transform Iceberg Data** before starting this exercise.

### Objectives

In this scene, you will:

- Find the Asterion fuel-pump telemetry table in Catalog.
- Review the table structure and engineering measurements.
- Ask AI Assist to explain the data in engineering terms.
- Create a reusable view with a calculated temperature deviation.
- Verify the temperature deviation for car `01` on lap `46`.

## Task 1: Open the Data Catalog demo

![Asterion screenshot placeholder: Sidebar navigation showing Catalog and Data Catalog](images/task-1-open-data-catalog.png)

Open the Data Catalog demo from the LiveStack sidebar:

1. In the left sidebar, expand **Catalog**.
2. Select **Data Catalog**.
3. Confirm that the page title is **Data Catalog**.
4. Click **Open Data Studio**.

![Asterion screenshot placeholder: Data Catalog page showing Open Data Studio and login information](images/task-1-open-data-studio.png)

This is the Catalog stage of the AI Lakehouse. You will explore curated telemetry produced by the prepared Iceberg transformation and create a reusable view for engineering analysis.

## Task 2: Open Catalog in Data Studio

![Asterion screenshot placeholder: Data Studio navigation showing Catalog](images/task-2-open-data-studio-catalog.png)

Open **Catalog** in **Oracle Data Studio**:

1. If prompted, sign in with the `PG` username and password provided in the LiveStack page.
2. In Data Studio, select **Catalog** from the left navigation.
3. Confirm that the Catalog page opens.

Data Studio Catalog provides a searchable list of database objects. You will use it to find the fuel-pump telemetry table, understand its contents, and create a reusable engineering view.

## Task 3: Find the AIEL_PUMP_SOURCE table

![Asterion screenshot placeholder: Data Studio Catalog search results for AIEL_PUMP_SOURCE](images/task-3-search-pump-source-table.png)

Find the **AIEL_PUMP_SOURCE** table in Catalog:

1. In the Catalog search field, enter:

    ```text
    AIEL_PUMP_SOURCE
    ```

2. Press **Enter**.
3. Confirm that `AIEL_PUMP_SOURCE` appears in the results.
4. Confirm that the table is owned by `PG`.
5. Select `AIEL_PUMP_SOURCE` to open the table details.

Each row represents fuel-pump measurements associated with an engineering case, race car, and lap.

The table contains measurements that support:

- Fuel-pump temperature analysis.
- Operating limit comparisons.
- Fuel pressure and flow analysis.
- Engineering investigations across recorded laps.

**Note:** Car identifiers are stored as text. Use `01`, including the leading zero, when identifying the car in this exercise.

## Task 4: Review the table and launch AI Assist

![Asterion screenshot placeholder: AIEL_PUMP_SOURCE table details showing AI Assist](images/task-4-open-pump-table-ai-assist.png)

Review the `AIEL_PUMP_SOURCE` table and launch AI Assist:

1. Review the table overview.
2. Review the available detail tabs, such as **Columns**, **Preview**, **Data Definition**, **Lineage**, and **Impact**.
3. Open **Columns** and locate the following fields:

    | Column | Description |
    | --- | --- |
    | `CASE_ID` | Engineering investigation identifier |
    | `CAR_ID` | Race car identifier |
    | `LAP_NO` | Lap number |
    | `PUMP_TEMP_C` | Fuel-pump temperature in degrees Celsius |
    | `LIMIT_C` | Operating temperature limit in degrees Celsius |
    | `PRESSURE_BAR` | Fuel pressure in bar |
    | `FLOW_LPH` | Fuel flow in litres per hour |

4. Open **Preview** and locate case `ASTERION-R1`, car `01`, lap `46`.

![Asterion screenshot placeholder: Fuel-pump telemetry preview showing car 01 and lap 46](images/task-4-preview-pump-telemetry.png)

5. Review the recorded temperature, operating limit, pressure, and flow.
6. Click **AI Assist**.

## Task 5: Review the Table AI Assist create-view workspace

![Asterion screenshot placeholder: Table AI Assist showing AIEL_PUMP_SOURCE and Create View](images/task-5-review-table-ai-assist-view.png)

Review the Table AI Assist create-view workspace:

1. Confirm that **Source Table Name** is `AIEL_PUMP_SOURCE`.
2. Set **Target Type** to **Create View**.
3. In **Target Name**, enter:

    ```text
    AIEL_PUMP_LAPS
    ```

4. Review **Add Step**.
5. Click **Add or replace column**.
6. Enter the following prompt in AI Assist:

    ```text
    Explain what one row represents in this table.
    Keep every source row and column.
    Add a numeric column named DELTA_C that subtracts
    LIMIT_C from PUMP_TEMP_C.
    Show the SQL for review.
    ```

7. Click **Ask AI**.

![Asterion screenshot placeholder: AI Assist prompt and generated SQL for temperature deviation](images/task-5-ask-ai.png)

8. Review the generated SQL and confirm that the calculation is equivalent to:

    ```sql
    PUMP_TEMP_C - LIMIT_C
    ```

9. Confirm that the new column is named `DELTA_C`.

![Asterion screenshot placeholder: Table AI Assist showing the DELTA_C derived column](images/task-5-delta-c.png)

The `DELTA_C` column represents the difference between the recorded pump temperature and its operating limit.

- A positive value indicates that the temperature exceeds the operating limit.
- A zero value indicates that the temperature equals the operating limit.
- A negative value indicates that the temperature is below the operating limit.

**Note:** Keep all source rows and columns in the view. Do not filter the view to a particular car or lap.

The source table remains unchanged. The new view provides a reusable calculation for engineering analysis.

## Task 6: Create and verify the fuel-pump lap view

Create and verify the `AIEL_PUMP_LAPS` view:

1. Click **Save** to save the view configuration.
2. Click **Create View**, then confirm with **Yes**.

![Asterion screenshot placeholder: Table AI Assist showing the Create View action](images/task-6-create-pump-laps-view.png)

3. Open the SQL worksheet using the same database account.

![Asterion screenshot placeholder: Data Studio SQL worksheet](images/task-6-open-sql-worksheet.png)

**Note:** If AI Assist cannot create the view, use the SQL worksheet to create it:

```sql
CREATE OR REPLACE VIEW AIEL_PUMP_LAPS AS
SELECT p.*,
       p.PUMP_TEMP_C - p.LIMIT_C AS DELTA_C
FROM PG.AIEL_PUMP_SOURCE p;
```

4. Run the following query to verify the view:

    ```sql
    SELECT CASE_ID,
           CAR_ID,
           LAP_NO,
           PUMP_TEMP_C,
           LIMIT_C,
           DELTA_C,
           PRESSURE_BAR,
           FLOW_LPH
    FROM AIEL_PUMP_LAPS
    WHERE CASE_ID = 'ASTERION-R1'
      AND CAR_ID = '01'
      AND LAP_NO = 46;
    ```

5. Confirm that the result contains the following measurements:

    | Measurement | Expected result |
    | --- | --- |
    | Case ID | ASTERION-R1 |
    | Car ID | 01 |
    | Lap | 46 |
    | Pump temperature | 138 °C |
    | Operating limit | 125 °C |
    | Temperature deviation | +13 °C |
    | Pressure | 3.2 bar |
    | Flow | 74 L/h |

![Asterion screenshot placeholder: SQL query results showing the verified lap-46 measurements and DELTA_C](images/task-6-verify-pump-laps-view.png)

The fuel-pump temperature exceeded its operating limit by 13 °C on lap 46.

This establishes the temperature deviation recorded in the telemetry. It does not establish the mechanical root cause.

6. Return to Catalog and search for `AIEL_PUMP_LAPS`.
7. Confirm that the new view is available.

![Asterion screenshot placeholder: Data Studio Catalog showing the AIEL_PUMP_LAPS view](images/task-6-catalog-pump-laps-view.png)

**Important:** Retain the `AIEL_PUMP_LAPS` view. If you are following the Foundation learning path, this view is required for Foundation F2.

## Conclusion: Business Outcome

The Data Catalog scene shows how Asterion Racing can turn curated engineering telemetry into a reusable data product.

Engineers can discover fuel-pump measurements, understand the table structure, and use AI Assist to create a view that consistently calculates temperature deviation without modifying the source data.

The resulting `AIEL_PUMP_LAPS` view provides a common foundation for engineering investigations, lap comparisons, dashboards, and subsequent analysis.

For Asterion, this ensures that engineers reviewing a temperature excursion use the same underlying measurements and calculation.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
