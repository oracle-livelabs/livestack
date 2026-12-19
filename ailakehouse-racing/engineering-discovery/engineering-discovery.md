# Semantic and Visual Discovery

## Introduction

Choose **Semantic & Visual Discovery** under **Serve AI**. Inspect the cooling design watchlist and engineering signal feed.

Oracle AI Vector Search ranks text and image embeddings against cooling design records. Private AI produces the image embeddings. The discovery workspace also retrieves order evidence through a registered native Oracle tool.

Estimated Time: **12 minutes**

### Objectives

- Open the discovery workspace
- Search by design intent
- Search by example drawing
- Trace a validation question to evidence

## Prerequisites

Complete the initial ADB model registration and Private AI drawing index before starting. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

<!-- VIDEO LOCATION
Capture: A walkthrough of engineering discovery from the opening navigation through the final verification step.
-->

## Task 1 Open the discovery workspace

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-discovery-workspace.png
Capture: The semantic and visual discovery workspace.
-->

1. Choose **Semantic & Visual Discovery** under **Serve AI**.
2. Inspect the cooling design watchlist and engineering signal feed.

## Task 2 Search by design intent

<!-- SCREENSHOT REQUIRED
File: images/task-2-search-by-design-intent.png
Capture: Ranked text matches for the revised inlet.
-->

1. Search the watchlist for `revised low-mass duct that improves inlet airflow`.
2. Compare match distance and thermal margin across designs and open the relevant specification.

## Task 3 Search by example drawing

<!-- SCREENSHOT REQUIRED
File: images/task-3-search-by-example-drawing.png
Capture: Ranked image results for the uploaded Design B PNG.
-->

1. Use [Design B’s drawing](../_deploy/ll-asterion-racing/ingestion/frontend/public/designs/b.png).
2. Under **Match a cooling drawing**, upload the PNG and select **Match image**.
3. Inspect the nearest visual result.

## Task 4 Trace a validation question to evidence

<!-- SCREENSHOT REQUIRED
File: images/task-4-trace-a-validation-question-to-evidence.png
Capture: TP-204 open from the matching engineering notice.
-->

1. Open the matched design and inspect the required tests and available site capacity.
2. Search the engineering feed for `leak test and mounting bracket before release` and open TP-204.

## Search for engineering passages

Search for `pressure drop above 2 kPa per minute` and inspect the section and document IDs returned in **Matching engineering passages**. Open QA-44 and compare the cited procedure with TP-204. For visual matching, download and upload the revised inlet or exchanger query image supplied by the application. These images are held out from the index. Compare the top-ranked design and inspect the distance before drawing a conclusion.

## Task 5 Check a kit order issue

<!-- SCREENSHOT REQUIRED
File: images/task-5-check-a-kit-order-issue.png
Capture: The native order-evidence result showing draft status and pending tests.
-->

1. In **Ask about a kit order**, select KIT-PO-204 and check its release status.
2. Verify the tool reports the draft sourcing scenario, the planned receipt and the physical tests still pending.
3. Open the relational order detail to compare the cost and timeline.
4. This step requires the native order evidence tool configured by the Asterion AI setup script.

## Conclusion and Business Outcome

Engineering can find a design from a problem statement or drawing and verify whether its associated kit order is ready.
