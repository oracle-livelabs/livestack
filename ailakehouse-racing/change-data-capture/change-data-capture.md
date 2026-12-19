# Supplier Shipment Change Capture

## Introduction

Commit a shipment timing change in the source database and verify it arrives in ADB through GoldenGate.

A committed Oracle source change is captured by GoldenGate Extract and applied to the ADB mirror by Replicat. A Silver view selects the newest update per supplier. Gold uses the effective ETA to recompute delivery margin and eligibility.

Estimated Time: **12 minutes**

### Objectives

- Open the CDC workspace
- Inspect the mapping
- Start capture
- Commit a supplier change
- Verify the Bronze mirror
- Verify an update

## Prerequisites

Use a workshop Oracle source with supplemental logging, GoldenGate Studio and runtime, and the Asterion ADB target. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

<!-- VIDEO LOCATION
Capture: A walkthrough of change data capture from the opening navigation through the final verification step.
-->

## Task 1 Open the CDC workspace

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-cdc-workspace.png
Capture: The CDC workspace and GoldenGate Studio link.
-->

1. In **Ingest**, open **Change Data Capture (GoldenGate Studio)**.
2. Check source configuration and open GoldenGate Studio.

## Task 2 Inspect the mapping

<!-- SCREENSHOT REQUIRED
File: images/task-2-inspect-the-mapping.png
Capture: The source and ADB target mapping in Studio.
-->

1. Open the supplier change pipeline.
2. Map source SUPPLIER_SHIPMENT_UPDATE to target BRONZE_SUPPLIER_CDC.
3. Verify the update ID key and the supplier, projected hour, reason and timestamp fields.

## Task 3 Start capture

<!-- SCREENSHOT REQUIRED
File: images/task-3-start-capture.png
Capture: The job details showing Extract and Replicat running.
-->

1. Validate and deploy the pipeline.
2. Confirm that both Extract and Replicat are running before making a source change.

## Task 4 Commit a supplier change

<!-- SCREENSHOT REQUIRED
File: images/task-4-commit-a-supplier-change.png
Capture: The submitted source update with its returned identifier.
-->

1. Select Lumen and enter projected arrival hour 123 and a delay reason.
2. Select **Save source change** and record the returned update ID.

## Task 5 Verify the Bronze mirror

<!-- SCREENSHOT REQUIRED
File: images/task-5-verify-the-bronze-mirror.png
Capture: The matching Bronze row and its projected arrival.
-->

1. Refresh the mirror and locate the exact update ID.
2. Verify the source timestamp and projected hour.
3. If the record is pending, inspect GoldenGate lag and diagnostics before sending another change.

## Task 6 Verify an update

<!-- SCREENSHOT REQUIRED
File: images/task-6-verify-an-update.png
Capture: The revised projection for the same update ID in the dashboard sourcing view.
-->

1. From the replicated row, select **Edit source record**.
2. Change the projected hour and save the update.
3. Confirm the source returns the original update ID.
4. After replication, refresh Bronze and verify that the hour changed on that row.
5. Open **Operations Dashboard**. Verify the supplier’s updated arrival, delivery margin, eligibility and matching CDC change ID. For the initial T+123 projection, Lumen becomes late relative to the T+120 deadline. Set the source record back to T+114 at the end of the exercise and verify the dashboard again shows six hours of lead time.

## Conclusion and Business Outcome

Operations can trace a changed sourcing decision to the supplier update and compare it against the original estimate.


### Compare an earlier change

Open **Baseline and effective supplier ETAs**. The historical EC-196 Vela quote started at T+102, and two source timing snapshots moved its effective ETA to T+110. Use EC-204 Lumen for the live insert and update exercise. This keeps the historical quality hold separate from the current sourcing decision.
