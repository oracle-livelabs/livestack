# Publish Prepared Data to Iceberg

After [Transform Iceberg Data](../process-bronze-to-silver/process-bronze-to-silver.md), use Oracle Data Transforms to publish the curated fuel-pump telemetry from Oracle Autonomous Database to Apache Iceberg. Verify the publication in two places: the Iceberg catalog identifies the published table, and the table data lets you trace the lap-46 observation back to its Oracle source.

This optional exercise uses the **Apache Iceberg REST catalog** as the publication destination. In the separate F2 lab, the **AIDP external catalog** gives the agent access to your learner-owned Oracle view, `AIEL_PUMP_LAPS`. Keep that F2 handoff pointed to the Oracle view.

## 1. Check the Iceberg catalog connection

1. Open project `peakgear` in Oracle Data Transforms and locate the **Apache Iceberg** connection `pg-iceberg` used by the publication load.
2. Compare its REST catalog endpoint with the one supplied for your reservation. Use the prepared connection. If registration is part of your assigned setup, select **Apache Iceberg**, enter the supplied REST URL and use the workshop’s catalog authentication. Test the connection before saving it.
3. Browse the catalog namespaces and confirm that the connection resolves the workshop’s Iceberg datastores. Identify the `gold` target namespace.

## 2. Inspect and run the prepared publication

1. Under **Data Loads**, open `dataLoad`. Keep the inherited `GOLD_PRODUCTS` mapping. If the telemetry mapping is absent, select Oracle source `PG.AIEL_PUMP_SOURCE`, choose target `pg-iceberg` / `gold` and **Append**, then save. Inspect the Oracle source and verify that it exposes the curated fuel-pump observation from the transformation. Record the configured Iceberg target namespace and table name for verification.
2. Confirm the Gen2 publication settings: **Apache Iceberg** target, **Iceberg incremental** load mode and **Append** target preload action. An additional run can append another copy of the source rows.
3. Validate the load, run it once, and inspect the job status and any errors. The load reads the Oracle source and writes to the Iceberg target.

## 3. Verify the published dataset

1. With the environment owner, verify the published table through the catalog. Record only the format version, snapshot ID, data-file and record counts, and column types. Keep raw catalog responses private because they can include storage credentials. Match the namespace and table identifier to the publication job and inspect the telemetry columns.
2. Read the published table through the available Iceberg datastore. Locate case `ASTERION-R1`, car `01`, lap `46`. Compare that record with the curated Oracle source: fuel-pump temperature **138°C**, operating limit **125°C**, pressure **3.2 bar**, and flow **74 L/h**. Check that the car identifier retains its leading zero.

A committed snapshot confirms publication. If the target declares `PRESSURE_BAR` as `DECIMAL(38,0)`, record a precision mismatch: it cannot store 3.2 bar. Verify the actual Iceberg row before accepting the measurement. Repeating Append will not correct the datatype.
