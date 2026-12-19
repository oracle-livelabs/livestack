# Thermal Event Monitoring

## Introduction

In **Serve Data**, open **Thermal Event Monitoring**. Each activity uses the Asterion workspace and its connected Oracle services.

Semantic search uses Oracle embeddings and cosine distance for both the designs and engineering notices. The live section consumes typed telemetry from the Bronze landing table through Silver and Gold views.

Estimated Time: **10 minutes**

### Objectives

- Open the engineering signal feed
- Search cooling designs by engineering intent
- Review critical events
- Search notices by intent

## Prerequisites

Complete the seed and in-database text model registration before starting. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

## Task 1 Open the engineering signal feed

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-engineering-signal-feed.png
Capture: The engineering signal feed and cooling design search above it.
-->

1. In **Serve Data**, open **Thermal Event Monitoring**.
2. Review the initial watch results and the engineering signal feed.

## Task 2 Search cooling designs by engineering intent

<!-- SCREENSHOT REQUIRED
File: images/task-2-search-cooling-designs-by-engineering-intent.png
Capture: Ranked design results for the revised inlet question.
-->

1. Search for `lightweight revised inlet for more airflow`.
2. Compare vector distance and thermal margin.
3. Smaller distance indicates a closer semantic match.

## Task 3 Review critical events

<!-- SCREENSHOT REQUIRED
File: images/task-3-review-critical-events.png
Capture: The Critical filter with both cars’ alarm notices and measurement context.
-->

1. Select **Critical** in the feed.
2. Compare coolant and delivered power for AR-01 and AR-02.
3. Open ER-101 from either record to trace the engineer’s likely cause.

## Task 4 Search notices by intent

<!-- SCREENSHOT REQUIRED
File: images/task-4-search-notices-by-intent.png
Capture: A ranked notice for leak testing with the evidence link and the latest streaming telemetry section.
-->

1. Clear the severity filter and search for `test for leaks before releasing a completed kit`.
2. Inspect the ranked notice, open the test plan and identify which checks remain open.

## Conclusion and Business Outcome

The thermal team can connect a signal to its evidence and review incoming replay records without altering the completed-race baseline.

