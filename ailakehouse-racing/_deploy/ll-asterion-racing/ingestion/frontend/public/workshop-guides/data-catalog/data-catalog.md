# Data Catalog and AI Assist

How far above or below its operating limit was the fuel pump on each lap? Use the telemetry you prepared in [Transform Iceberg Data](../process-bronze-to-silver/process-bronze-to-silver.md) to create a view in your own Oracle schema. In F2, your agent will query that saved view for a specific case, car and lap.

## Explore the telemetry and draft your view

1. Open **Catalog → Data Catalog**. Choose **Open Data Studio**, enter Catalog and locate `PG.AIEL_PUMP_SOURCE`. Inspect its columns and preview the observation for `ASTERION-R1`, car `01`, lap `46`.
2. In your own words, ask AI Assist to explain the two temperature fields and draft SQL for a view named `AIEL_PUMP_LAPS`. The view should retain every source row and all seven source columns, and add a numeric `DELTA_C` in degrees Celsius. A positive value should mean the pump exceeded its limit.
3. In the recipe, request a derived numeric column named `DELTA_C`. Inspect the generated expression: subtract `LIMIT_C` from `PUMP_TEMP_C`. If the recipe shows only a SELECT preview, use that reviewed projection in your learner-owned CREATE VIEW statement in the worksheet. A recipe preview alone does not publish a view. Inspect the draft before running it. Which reading is the baseline? What would the derived value mean for a lap below the limit? Check that the draft preserves the case, car and lap key, pressure and flow, and has no filter that would discard a reading. Revise the draft if needed.

## Create and query your view

1. In **Process → Transform Iceberg Data**, use **Open SQL worksheet to inspect AIEL_PUMP_SOURCE** if you need a worksheet. Confirm your sign-in with `SELECT USER FROM dual;`. As the assigned learner, run your reviewed view definition against `PG.AIEL_PUMP_SOURCE`. Creating the persistent view in your schema publishes the F1 artifact.
2. Query your view for case `ASTERION-R1`, car `01`, lap `46`. Apply that selection in your verification query. Compare the returned row with the source.

   | CASE_ID | CAR_ID | LAP_NO | PUMP_TEMP_C | LIMIT_C | PRESSURE_BAR | FLOW_LPH | DELTA_C |
   | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
   | ASTERION-R1 | `01` | 46 | 138 | 125 | 3.2 | 74 | +13 |

3. Explain the **+13°C** result using the two source measurements. Keep your view for the **save view** scene. You will verify its owner there and record the handoff for F2.
