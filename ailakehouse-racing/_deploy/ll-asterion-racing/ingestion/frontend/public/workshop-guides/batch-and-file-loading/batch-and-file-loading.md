# Batch and File Loading

Load the component master extract from Object Storage into the assigned Bronze table using Oracle Data Studio. Race telemetry is supplied separately through the Iceberg transformation.

## Load the source file

1. Copy the **Object Storage prefix**, open **Data Studio**, and select Data Load. In Cloud Store, use the public URL option to browse the prefix and select `product_master_raw.csv`.
2. Review the 14 source columns and the destination in PG before running the initial load. Check the job's accepted and rejected counts. The supplied extract contains 91 records for 88 distinct normalized SKUs. Bronze preserves the source records.
3. Inspect the resulting Bronze table and the load history before deciding whether another load is needed.

## Check a reload

Reload retries the native Data Studio operation. Check the saved source, URL validity, selected filename and target action first. Appending the same file can duplicate records. If Data Studio reports `ORA-20011: Invalid object URI`, record the job ID, time and operation, and compare the saved file selection with a fresh listing from the current prefix. Keep the access URL private. A failed reload alone does not invalidate the successful first load.
