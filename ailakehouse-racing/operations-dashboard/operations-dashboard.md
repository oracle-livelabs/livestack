# Operations Dashboard

## Introduction

Two Asterion Racing cars overheated in the completed race. Open the command center to review the measurements and compare cooling designs, then trace the preferred design to the physical checks and available capacity.

The dashboard serves Oracle Gold views rather than querying each source interactively. Its watched-design result combines relational facts, vector scores, property-graph requirements, and spatial distance.

Estimated Time: **10 minutes**

### Objectives

- Open the command center
- Investigate the temperature rise
- Search and compare cooling designs
- Inspect Design B and site capacity
- Inspect the JSON Duality document

## Prerequisites

Use a provisioned Asterion workshop with the seed data and both vector indexes loaded. See the [deployment instructions](../_deploy/ll-asterion-racing/README.md).

<!-- VIDEO LOCATION
Capture: A walkthrough of operations dashboard from the opening navigation through the final verification step.
-->

## Task 1 Open the command center

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-command-center.png
Capture: The Command Center with the completed race metrics and Serve Data navigation.
-->

1. On the welcome page, review the next-race timeline and the kit delivery deadline.
2. In the sidebar, expand **Serve Data** and select **Operations Dashboard**.
3. Review peak coolant temperature, over-limit samples, reduced-power samples, watched designs, and delivered kits.

## Task 2 Investigate the temperature rise

<!-- SCREENSHOT REQUIRED
File: images/task-2-investigate-the-temperature-rise.png
Capture: The temperature chart with the limit line and both car traces in the selected 40-minute window.
-->

1. In **Completed race telemetry**, compare the full race with the final 40 minutes. Check where each car crosses the operating limit.
2. Select **Power %**. Find the periods when delivered power falls below requested power.
3. Open the **post-race report**. Identify the engineer's likely contributor and the recommended follow-up.

## Task 3 Search and compare cooling designs

<!-- SCREENSHOT REQUIRED
File: images/task-3-search-and-compare-cooling-designs.png
Capture: Semantic search results showing ranked cooling designs, match distance and thermal margins.
-->

1. Enter `lightweight revised inlet with a mounting bracket` in **Semantic search**. Compare the Oracle vector distances, thermal margins, and added mass.
2. Use the family filters to narrow the list. Compare Design B with Design C to identify the lighter design that meets the prepared simulation limit.
3. Download the supplied [Design B drawing](../_deploy/ll-asterion-racing/ingestion/frontend/public/designs/b.png), open **Match a cooling drawing**, upload it, and select **Match image**. Inspect the ranked results. Clear the image match to return to text search.

## Task 4 Inspect Design B and site capacity

<!-- SCREENSHOT REQUIRED
File: images/task-4-inspect-design-b-and-site-capacity.png
Capture: Design B detail with linked requirements and site capacity markers.
-->

1. Select **Design B**. Review its specification and prepared results for both completed-race and next-race conditions.
2. Open the specifications or test plan from the linked bracket, mounting inspection, and leak test requirements.
3. Select a marker on the site map. Compare free and reserved capacity with the site table and review the Oracle Spatial distance to the circuit.
4. Close the design and inspect the sourcing scenarios. Compare the deadline and budget outcomes. Review which physical validation and delivery gates remain pending.

## Task 5 Inspect the JSON Duality document

<!-- SCREENSHOT REQUIRED
File: images/task-5-inspect-the-json-duality-document.png
Capture: The Design B JSON Duality tab showing nested simulation and site-capacity arrays.
-->

1. Reopen Design B and select **JSON Duality View**.
2. Compare the nested simulation and site-capacity records with the engineering detail.
3. Select **Copy JSON** to inspect the Oracle JSON document outside the application.

## Conclusion and Business Outcome

Thermal evidence, site capacity and physical gates can be compared in one place while the original race record remains intact.
