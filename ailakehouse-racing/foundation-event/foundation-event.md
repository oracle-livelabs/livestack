# Foundation Session 1 — Prepare and Explore Data with SQL and AI

**75 minutes** · Oracle Autonomous AI Lakehouse

Asterion Racing has one week to respond after both cars reduced power. Trace the fuel-pump evidence, compare three prepared designs, and recommend one for sourcing. Save a view that your Session 2 agent can query.

## Before you begin

Open your assigned Asterion environment. Use the facilitator-provided Oracle schema, Data Studio sign-in, and Data Transforms project. The prepared flow starts with an Iceberg table and targets `AIEL_PUMP_SOURCE` in your assigned schema. Your facilitator provides the checkpoint location. Keep the same reservation for all three sessions.

You will show a source row and a saved SQL view, cite an engineering passage, explain why B qualifies, and inspect the tool call that identifies the bracket and required checks.

## 1. Open the engineering case — 10 minutes

Open the Asterion app. Use **Serve Data → Operations Dashboard** to see the wider cooling investigation. That dashboard includes elapsed-minute **coolant** measurements with a 108°C coolant operating limit. In this exercise you will work with separate **fuel-pump** measurements keyed by race lap and a 125°C pump limit.

The workshop uses fictional records. Car 01 at lap 46 is the supplied event observation. Laps 41–45 and 47–49 are synthetic context. The Iceberg source marks their provenance in `EVIDENCE_ORIGIN`.

<!-- SCREENSHOT REQUIRED: Asterion dashboard and event opening context. -->

## 2. Run the Iceberg transform and create the view — 30 minutes

1. In **Process → Transform Iceberg Data**, open Data Transforms. In **asterion_medallion**, open **standardize_fuel_pump_laps**.
2. Confirm the source is `BRONZE_FUEL_PUMP_ICEBERG`, the Oracle external table over `bronze.fuel_pump_telemetry`. Confirm the target is `AIEL_PUMP_SOURCE` in your assigned schema. Inspect the incremental mapping keys `CASE_ID`, `CAR_ID`, and `LAP_NO`. The mapping trims the identifiers, uppercases the case ID, and copies the already-normalized numeric measurements. Car ID remains text so the leading zero survives.
3. Validate and execute the mapping. Verify successful completion and inspect the row counts. In SQL Worksheet, confirm your schema and compare the supplied source row with the curated output.

    ```sql
    SELECT SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA') AS learner_schema FROM dual;

    SELECT case_id, car_id, lap_no, pump_temp_c, limit_c, pressure_bar, flow_lph,
           evidence_origin
    FROM bronze_fuel_pump_iceberg
    WHERE case_id = 'ASTERION-R1' AND car_id = '01' AND lap_no = 46;

    SELECT case_id, car_id, lap_no, pump_temp_c, limit_c, pressure_bar, flow_lph
    FROM aiel_pump_source
    WHERE case_id = 'ASTERION-R1' AND car_id = '01' AND lap_no = 46;
    ```

    Expect the supplied row to read **138°C**, **125°C**, **3.2 bar**, **74 L/h**. The source labels it `KIT_SUPPLIED`. The shared target carries nine rows on a fresh run. A repeat run keeps the same nine keys. The target omits the source-only provenance column to preserve the shared interface.

4. In the app, open **Catalog → Data Catalog**, launch Data Studio and open **Catalog**. Find `AIEL_PUMP_SOURCE` in your schema. Open AI Assist and ask it to explain the measurement fields and draft a view named `AIEL_PUMP_LAPS` exposing every source row plus `DELTA_C` as pump temperature minus operating limit in degrees Celsius.
5. Inspect the generated SQL. Keep all source columns and rows, including below-limit rows if present. Match the following definition, then create it in your schema from Data Studio or SQL Worksheet using the reviewed SQL.

    ```sql
    CREATE VIEW AIEL_PUMP_LAPS AS
    SELECT s.*, (s.pump_temp_c - s.limit_c) AS delta_c
    FROM aiel_pump_source s;
    ```

6. Query your view. Expect one row with **01, 46, 138, 125, 13**.

    ```sql
    SELECT car_id, lap_no, pump_temp_c, limit_c, delta_c
    FROM aiel_pump_laps
    WHERE case_id = 'ASTERION-R1' AND car_id = '01' AND lap_no = 46;
    ```

<!-- SCREENSHOTS REQUIRED: Mapping and completed job, Data Studio Catalog and AI Assist draft, learner view and lap-46 query result. -->

## 3. Find the report and compare simulations — 20 minutes

1. Open **Serve AI → Semantic & Visual Discovery**. Select **Search Foundation engineering evidence**. Search for *fuel-pump temperature, pressure and flow at lap 46*. Open `ENG-RPT-01` in **Matching engineering passages**. Verify the reading, limit, pressure and flow. The passage supports further investigation. It cannot establish a mechanical root cause by itself.
2. Open **Serve AI → Ask Your Data**. Choose the suggested `AIEL_SIMS` question and use **Run SQL** to view generated SQL and returned rows together. Verify that the SQL uses `AIEL_SIMS`, checks `PEAK_PCT <= 100`, and compares `ADDED_KG` among eligible designs. Keep all three source IDs visible. If the generated SQL uses a different table or measurement, refine the question and inspect the regenerated SQL.
3. Confirm the prepared results. Percent means percent of the fuel-pump operating limit.

    | Design | Peak | Added mass | Source | Eligibility |
    |---|---:|---:|---|---|
    | A | 112% | 0 kg | SIM-A | Over limit |
    | B | 96% | 0.4 kg | SIM-B | Eligible |
    | C | 94% | 1.1 kg | SIM-C | Eligible |

<!-- SCREENSHOTS REQUIRED: ENG-RPT-01 search result, Select AI generated SQL and simulation rows. -->

## 4. Recommend B for sourcing — 10 minutes

Explain that B meets the temperature limit and adds 0.7 kg less than C. `SPEC-B` links the recommendation to the `EC-204` sourcing approval. Sourcing approval precedes assembly, physical validation, and human engineering release.

In **Serve AI → Racing Operations Agents**, select **Foundation requirements** and run the suggested question. Inspect **Registered tool calls** for `AIEL_FOUNDATION_REQUIREMENTS`. Check that its evidence identifies `BRACKET-B` and both **Mounting inspection** and **Leak test**, with `TP-B-01` as the plan. These are required checks for each completed kit. No test result or release is implied.

<!-- SCREENSHOT REQUIRED: Foundation requirements team answer and tool trace. -->

## 5. Save your Session 2 handoff — 5 minutes

1. In SQL Worksheet, confirm the current schema is your assigned learner schema and that it owns the view. Rerun the lap-46 query from step 2 and confirm the result is `01, 46, 138, 125, 13`.

    ```sql
    SELECT SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA') AS learner_schema FROM dual;

    SELECT USER AS view_owner, view_name
    FROM user_views
    WHERE view_name = 'AIEL_PUMP_LAPS';
    ```

2. In a terminal, run the checkpoint writer using the script location, private checkpoint path, and learner ID supplied by your facilitator. Replace the uppercase placeholders, keeping the quotes around paths and the learner ID. Use the schema returned by SQL Worksheet.

    ```sh
    python3 "HANDOFF_SCRIPT_PATH" "PRIVATE_CHECKPOINT_PATH" "ASSIGNED_LEARNER_ID" F1 schema=VERIFIED_SCHEMA view=AIEL_PUMP_LAPS
    ```

3. Confirm the terminal reports **Saved F1**. Open the checkpoint at the same private path and verify that `learner_id` matches your assignment, `case_id` is `ASTERION-R1`, `completed` includes `F1`, and `foundation.schema` and `foundation.view` match the verified schema and `AIEL_PUMP_LAPS`. If the write fails or any value differs, ask the facilitator to check the path and learner assignment before continuing.
4. Keep the reservation and the lap-46 query output or a screenshot. Share the schema and view through the room handoff. The Session 2 team adds the resolved external catalog reference and verifies access through its Oracle reader.

<!-- SCREENSHOT REQUIRED: Learner schema, view, and final query result with any credentials excluded. -->
