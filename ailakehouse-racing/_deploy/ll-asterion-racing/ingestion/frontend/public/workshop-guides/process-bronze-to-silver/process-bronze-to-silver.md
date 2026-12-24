# Transform Iceberg Data

Trace the fuel-pump observation from the prepared Iceberg source into your Oracle schema. You will run the prepared Data Transforms flow and use the same case, car and lap to compare the reading on both sides.

## Inspect the source and target

1. Open **Process → Transform Iceberg Data**. Choose **Open Data Transforms**. Open project `peakgear_medallion` and its prepared workflow `wf_f1_pump_telemetry`.
2. Inspect the workflow’s SQL step. Its source is the registered Iceberg external table `PG.AIEL_TELEMETRY_ICEBERG`. The step merges into `PG.AIEL_PUMP_SOURCE` on case, car and lap.
3. In the exercise page’s **Open SQL worksheet to inspect AIEL_PUMP_SOURCE** link, inspect the source before running the workflow:

   ```sql
   SELECT case_id, car_id, lap_no, pump_temp_c, limit_c, pressure_bar, flow_lph
   FROM pg.aiel_telemetry_iceberg
   WHERE case_id = 'ASTERION-R1' AND car_id = '01' AND lap_no = 46;
   ```

   Keep `'01'` as text. Record the four measurements and their units.

| Target column | Oracle type | Meaning |
| --- | --- | --- |
| `CASE_ID` | `VARCHAR2(40)` | Engineering case |
| `CAR_ID` | `VARCHAR2(8)` | Car identifier, including leading zeros |
| `LAP_NO` | `INTEGER` | Race lap |
| `PUMP_TEMP_C` | `NUMBER` | Measured fuel-pump temperature in °C |
| `LIMIT_C` | `NUMBER` | Fuel-pump operating limit in °C |
| `PRESSURE_BAR` | `NUMBER` | Pressure in bar |
| `FLOW_LPH` | `NUMBER` | Flow in litres per hour |

## Run the transform and compare the observation

1. Execute the prepared flow. Inspect the run status and errors. The SQL step can show DONE with zero processed rows even when the merged observation exists. Verify the keyed target row and measurements in the worksheet. The summary count alone cannot tell you whether that run inserted or updated it.
2. In the worksheet, repeat the source query with `FROM pg.aiel_pump_source`. Expect one row for that key. Compare the identifiers and all four measurements with the Iceberg row.
3. Check your result against the supplied Foundation record. For `ASTERION-R1 / 01 / 46`, the pump measured **138°C** against a **125°C** limit, with pressure of **3.2 bar** and flow of **74 L/h**.

Continue to [Data Catalog and AI Assist](../data-catalog/data-catalog.md) using this target in the same learner schema.
