# Engineering Requirements Network

## Introduction

Open **Engineering Requirements Network** under **Serve Data**. Select Design B and open its record. Find the bracket, mounting inspection and leak test requirements.. Each activity uses the Asterion workspace and its connected Oracle services.

Oracle SQL/PGQ traverses the property graph over physical design, requirement and document tables. The graph explorer runs a real graph query and returns the resulting records from the same schema.

Estimated Time: **10 minutes**

### Objectives

- Inspect Design B
- Adjust graph depth
- Open the Graph Query Explorer
- Review evidence hubs

## Prerequisites

Use the provisioned Asterion LiveStack with the shared racing seed data loaded. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

## Task 1 Inspect Design B

<!-- SCREENSHOT REQUIRED
File: images/task-1-inspect-design-b.png
Capture: Design B selected with its direct requirements.
-->

1. Open **Engineering Requirements Network** under **Serve Data**.
2. Select Design B and open its record.
3. Find the bracket, mounting inspection and leak test requirements.

## Task 2 Adjust graph depth

<!-- SCREENSHOT REQUIRED
File: images/task-2-adjust-graph-depth.png
Capture: The depth-two tree showing Design B, the leak test and TP-204.
-->

1. Choose depth 1 to inspect only direct requirements.
2. Change to depth 2 and follow the evidence links.
3. Open the shared test plan from both applicable requirements.

## Task 3 Open the Graph Query Explorer

<!-- SCREENSHOT REQUIRED
File: images/task-3-open-the-graph-query-explorer.png
Capture: Graph Query Explorer showing the SQL pattern and returned priority hubs.
-->

1. Select **Designs with linked requirements**.
2. Inspect the SQL property graph pattern and **Run query**.
3. Compare results with the graph above.

## Task 4 Review evidence hubs

<!-- SCREENSHOT REQUIRED
File: images/task-4-review-evidence-hubs.png
Capture: Evidence-hub result showing three citations to TP-204.
-->

1. Run **Evidence cited by multiple requirements**.
2. Locate TP-204 and verify that it has three citations. Run **Shared evidence and affected designs** with minimum 2 and look for QA-52, the fixture evidence shared by Designs B and C.
3. Compare with DS-B.

## Conclusion and Business Outcome

Design revisions can be reviewed together with the checks and source documents they affect.

