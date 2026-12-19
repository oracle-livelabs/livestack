# Data Catalog and AI Assist

## Introduction

Find and interpret the design and engineering evidence before preparing a thermal comparison view.

Oracle Data Studio indexes table metadata and descriptions. AI Assist uses the registered data context to explain columns and generate a view definition for attendee review.

Estimated Time: **12 minutes**

### Objectives

- Open the catalog
- Find the cooling records
- Open AI Assist
- Review a generated comparison view
- Verify the new data asset

## Prerequisites

Use Data Studio with an enabled AI Assist profile in the provisioned racing schema. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

## Task 1 Open the catalog

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-catalog.png
Capture: The Asterion catalog page and Data Studio launch link.
-->

1. Open **Catalog → Data Catalog**.
2. Use **Open Data Studio**, sign in and open **Catalog**.

## Task 2 Find the cooling records

<!-- SCREENSHOT REQUIRED
File: images/task-2-find-the-cooling-records.png
Capture: The COOLING_DESIGN table with column definitions and comments.
-->

1. Filter to the Asterion schema.
2. Search for COOLING_DESIGN and inspect its table description and DESIGN_ID, ADDED_KG and DOCUMENT_ID.
3. Preview the cooling alternatives.

## Task 3 Open AI Assist

<!-- SCREENSHOT REQUIRED
File: images/task-3-open-ai-assist.png
Capture: AI Assist showing an explanation for the thermal margin or added mass.
-->

1. Find GOLD_COOLING_WATCH and review its source columns.
2. Launch AI Assist and ask it to explain what the thermal margin and added mass mean.

## Task 4 Review a generated comparison view

<!-- SCREENSHOT REQUIRED
File: images/task-4-review-a-generated-comparison-view.png
Capture: The generated DESIGN_MARGIN_REVIEW definition.
-->

1. In the create-view workspace, ask for DESIGN_MARGIN_REVIEW over GOLD_COOLING_WATCH with design ID, added kilograms, simulated peak temperature and thermal margin.
2. Inspect the generated SQL and confirm one comparison row per design before creating it.

## Task 5 Verify the new data asset

<!-- SCREENSHOT REQUIRED
File: images/task-5-verify-the-new-data-asset.png
Capture: The catalog preview showing the three design margins.
-->

1. Search the catalog for DESIGN_MARGIN_REVIEW and inspect its data.
2. Confirm Design A has a negative margin and the two alternatives have positive margins.
3. Check that Design B adds less mass than Design C.

## Conclusion and Business Outcome

Engineers can discover a reusable dataset and validate a derived comparison before handing it to another team.
