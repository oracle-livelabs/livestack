# Table AI Assist

## Introduction

Use the recipe preview and AI Assist to extract analyst-ready values from the telemetry payload.

Data Studio recipes transform source data interactively. JSON paths are case-sensitive, and explicit numeric return types let Oracle compare temperature and power values after extraction.

Estimated Time: **10 minutes**

### Objectives

- Open the recipe workspace
- Inspect the preview
- Ask AI Assist for SQL
- Verify the prepared output

## Prerequisites

Use the provisioned Bronze race dataset and an enabled Data Studio AI Assist profile. The completed-race Bronze records are loaded during workshop setup. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

## Task 1 Open the recipe workspace

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-recipe-workspace.png
Capture: Data Studio recipe selection for BRONZE_RACE_EVENT.
-->

1. Choose **Process → Table AI Assist** and open Data Studio.
2. Start a recipe using BRONZE_RACE_EVENT.

## Task 2 Inspect the preview

<!-- SCREENSHOT REQUIRED
File: images/task-2-inspect-the-preview.png
Capture: The event identifier and raw JSON shown in the recipe preview.
-->

1. Find EVENT_ID and PAYLOAD.
2. Check which fields are strings in the landing table and how carId, coolantC, requestedPowerPct and deliveredPowerPct are represented inside JSON.

## Task 3 Ask AI Assist for SQL

<!-- SCREENSHOT REQUIRED
File: images/task-3-ask-ai-assist-for-sql.png
Capture: AI Assist showing the generated JSON extraction expressions.
-->

1. Edit the recipe.
2. Ask AI Assist to extract the car identifier as text and the coolant and power values as numbers.
3. Review case-sensitive JSON paths and numeric return types before applying the expressions.

## Task 4 Verify the prepared output

<!-- SCREENSHOT REQUIRED
File: images/task-4-verify-the-prepared-output.png
Capture: The prepared output preview showing car ID, temperature and power.
-->

1. Save the recipe output to TELEMETRY_AI_RECIPE_REVIEW.
2. Preview it and match an event ID to the Bronze race table.
3. Compare the extracted values to the source payload and to the completed-race telemetry shown in Operations Dashboard.

## Conclusion and Business Outcome

Analysts can check generated transformations against measured data while keeping the raw payload available for traceability.
