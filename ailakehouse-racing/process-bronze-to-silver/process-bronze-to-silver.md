# Transform Iceberg Data

## Introduction

Turn the raw cooling design master from Bronze Iceberg into standardized records in Oracle ADB.

ADB exposes the Iceberg snapshot through an external table. Data Transforms projects the standardized design ID and evidence references into the Silver target and uses the design key for incremental updates.

Estimated Time: **15 minutes**

### Objectives

- Open the medallion project
- Inspect the source and target
- Inspect the transform
- Run and verify

## Prerequisites

Use Data Transforms connections to Asterion Iceberg and ADB. The Asterion loader creates SILVER_COOLING_DESIGN_LAB. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

<!-- VIDEO LOCATION
Capture: A walkthrough of process bronze to silver from the opening navigation through the final verification step.
-->

## Task 1 Open the medallion project

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-medallion-project.png
Capture: The prepared Asterion medallion project in Data Transforms.
-->

1. In **Process**, choose **Transform Iceberg Data** and open Data Transforms.
2. Open the prepared **asterion_medallion** workshop project and select **standardize_cooling_designs_incremental**.

## Task 2 Inspect the source and target

<!-- SCREENSHOT REQUIRED
File: images/task-2-inspect-the-source-and-target.png
Capture: The Bronze external table and Silver target metadata.
-->

1. Use the prepared ADB external table BRONZE_COOLING_DESIGN_ICEBERG over bronze.cooling_design_raw as the source.
2. Select SILVER_COOLING_DESIGN_LAB as the Oracle target.
3. Verify the incoming design ID and evidence reference and the target primary key on DESIGN_ID.

## Task 3 Inspect the transform

<!-- SCREENSHOT REQUIRED
File: images/task-3-inspect-the-transform.png
Capture: The mapping canvas and expression for the standardized design ID.
-->

1. Open the prepared mapping.
2. Trim and uppercase the ID, trim name, family, description and evidence values, and map ADDED_KG as numeric.
3. Confirm DESIGN_ID is the match key and the target uses **Incremental** integration.

## Task 4 Run and verify

<!-- SCREENSHOT REQUIRED
File: images/task-4-run-and-verify.png
Capture: A completed mapping job and the Silver output with the three unique design IDs.
-->

1. Validate and execute the mapping.
2. Inspect the job row counts and errors.
3. Refresh **Silver output** in Asterion and compare all three IDs, numeric masses and evidence links.
4. To exercise a changed source snapshot, run **merge_cooling_design_changes** after the base publish exercise. Its two delta rows update B and insert B-R2. Verify a total of four Silver IDs and the changed B description. Rerunning that mapping leaves the same four IDs.

## Conclusion and Business Outcome

Repeated processing yields one prepared record per design with a traceable source and evidence ID.
