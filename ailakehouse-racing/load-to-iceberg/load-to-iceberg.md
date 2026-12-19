# Publish Prepared Data to Iceberg

## Introduction

Publish the Silver cooling design dataset from ADB to the workshop Iceberg catalog.

Data Transforms reads the Oracle publication view and writes the prepared data to the Gold namespace registered by the Iceberg catalog. The target is a workshop snapshot of Silver.

Estimated Time: **12 minutes**

### Objectives

- Open the load workspace
- Inspect the source and target
- Review the publication mapping
- Validate, run and verify

## Prerequisites

Use a populated SILVER_COOLING_DESIGN_LAB and a reachable, writable Asterion Iceberg connection. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

<!-- VIDEO LOCATION
Capture: A walkthrough of load to iceberg from the opening navigation through the final verification step.
-->

## Task 1 Open the load workspace

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-load-workspace.png
Capture: The prepared cooling design publication load in Data Transforms.
-->

1. Choose **Process → Load Data to Iceberg Catalog Server** and open Data Transforms.
2. Sign in and navigate to data loads.

## Task 2 Inspect the source and target

<!-- SCREENSHOT REQUIRED
File: images/task-2-inspect-the-source-and-target.png
Capture: The ADB publication view source and the Iceberg Gold destination.
-->

1. Open the prepared **publish_cooling_designs_incremental** load.
2. Select the Asterion ADB connection and COOLING_DESIGN_READY, the publication view over SILVER_COOLING_DESIGN_LAB.
3. Select the Asterion Iceberg target, gold namespace and cooling_design_ready table.
4. Create the gold namespace if required.

## Task 3 Review the publication mapping

<!-- SCREENSHOT REQUIRED
File: images/task-3-review-the-publication-mapping.png
Capture: The target schema and incremental merge setting for the workshop snapshot.
-->

1. Verify that the design ID, mass and evidence ID are preserved.
2. Confirm the target action is **Incremental Merge** and the selected merge key is DESIGN_ID for this workshop publication.
3. Compare a second run against the first and confirm the target still contains one row per design.

## Task 4 Validate, run and verify

<!-- SCREENSHOT REQUIRED
File: images/task-4-validate-run-and-verify.png
Capture: The completed job results and Gold catalog listing showing cooling_design_ready.
-->

1. Run the job and inspect its counts and errors.
2. Refresh the gold namespace in the Asterion app and verify cooling_design_ready appears.
3. Open the target datastore and compare the published records with the Silver source. The base exercise has three records.
4. Run the **merge_cooling_design_changes** Data Transforms mapping, then rerun **publish_cooling_designs_incremental**. Confirm there are now four rows. **B** has the revised description and **B-R2** is the new staging design. A second run leaves one row per design ID. The operations dashboard continues to show the original three canonical comparison candidates.

## Conclusion and Business Outcome

Analysts working with Iceberg can find and verify the same prepared engineering records published from ADB.
