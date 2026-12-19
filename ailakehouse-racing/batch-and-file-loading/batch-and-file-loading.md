# Batch and File Loading

## Introduction

Asterion receives a cooling design master as a CSV. Land it in a dedicated Bronze table through Oracle Data Studio.

Data Studio's load workflow copies the source CSV into an Oracle Bronze table while retaining the original engineering fields. The prepared Object Storage location can be used directly from Data Studio.

Estimated Time: **15 minutes**

### Objectives

- Open the demo
- Open Data Studio
- Select the file
- Check the target and preview
- Run and verify the load

## Prerequisites

Use the provisioned ADB and Data Studio. The application shows the authorized Object Storage URL when configured and provides a downloadable CSV. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

## Task 1 Open the demo

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-demo.png
Capture: The Batch and File Loading page showing the file name and raw table.
-->

1. In **Ingest**, choose **Batch & File Loading (Data Studio)**.
2. Confirm the filename cooling_design_raw.csv and target BRONZE_COOLING_DESIGN_RAW.

## Task 2 Open Data Studio

<!-- SCREENSHOT REQUIRED
File: images/task-2-open-data-studio.png
Capture: The Data Studio Data Load workspace after login.
-->

1. Select **Open Data Studio**, sign in with the workshop schema and open **Data Load**.
2. Choose a new load into the database.

## Task 3 Select the file

<!-- SCREENSHOT REQUIRED
File: images/task-3-select-the-file.png
Capture: The selected cooling_design_raw.csv in the data-load workspace.
-->

1. For Object Storage, choose **Cloud Store** and the public URL option.
2. Paste the displayed workshop URL and connect.
3. Select cooling_design_raw.csv and add it to the workspace.
4. For a downloaded CSV, choose the local-file source and add the same file.

## Task 4 Check the target and preview

<!-- SCREENSHOT REQUIRED
File: images/task-4-check-the-target-and-preview.png
Capture: The settings and file preview showing the headers and numeric ADDED_KG.
-->

1. Open the load settings.
2. Set the target to BRONZE_COOLING_DESIGN_RAW and select the option that treats the first row as headers.
3. Verify that ADDED_KG is numeric and that IDs A, B and C appear in the preview.

## Task 5 Run and verify the load

<!-- SCREENSHOT REQUIRED
File: images/task-5-run-and-verify-the-load.png
Capture: The completed load job and three design rows in the target table.
-->

1. Start the load and inspect the job result, including the rejected count.
2. Open the Bronze table and verify three distinct design IDs.
3. Check that the revised inlet adds 0.4 kg and references DS-B.

## Conclusion and Business Outcome

Analysts can inspect and validate raw design records before changing the data used in downstream decisions.
