# Kit Logistics Map

## Introduction

In **Serve Data**, choose **Kit Logistics Map** and select Design B. Locate engineering and assembly, inspection, and circuit receiving.

Oracle Spatial computes distance from the sites to the circuit and serializes planning polygons as GeoJSON. Leaflet displays those Oracle results alongside the relational capacity values.

Estimated Time: **10 minutes**

### Objectives

- Open the logistics map
- Review site capacity
- Inspect available capacity
- Connect capacity to fulfillment

## Prerequisites

Use the provisioned Asterion LiveStack with the shared racing seed data loaded. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

## Task 1 Open the logistics map

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-logistics-map.png
Capture: All site markers for Design B.
-->

1. In **Serve Data**, choose **Kit Logistics Map** and select Design B.
2. Locate engineering and assembly, inspection, and circuit receiving.

## Task 2 Review site capacity

<!-- SCREENSHOT REQUIRED
File: images/task-2-review-site-capacity.png
Capture: An assembly site marker pop-up and the capacity row.
-->

1. Select the assembly marker and compare its free and reserved values with the table.
2. Select the inspection site and check whether it has any free slots.

## Task 3 Inspect planning areas and available capacity

<!-- SCREENSHOT REQUIRED
File: images/task-3-inspect-planning-areas-and-available-capacity.png
Capture: Planning area polygons and the enabled free-capacity filter.
-->

1. Turn on **Planning areas** to inspect the Oracle Spatial boundaries.
2. Then choose **All visible sites** and enable **Sites with free capacity**.
3. Compare the remaining sites with the original view and review the distance to the circuit.

## Task 4 Connect capacity to fulfillment

<!-- SCREENSHOT REQUIRED
File: images/task-4-connect-capacity-to-fulfillment.png
Capture: Design A after filtering, showing whether any sites remain.
-->

1. Change the design to A.
2. Check whether the baseline has free capacity.
3. Return to Design B and identify the closest site with capacity.
4. Site capacity is distinct from physical release and delivery.

## Conclusion and Business Outcome

The logistics team can see where capacity exists relative to the circuit and coordinate work before the deadline.



### Compare alternate routes

Enable **Planned transfers** with Design B selected. Compare EC-204's T+114 plan with the west reserve route at T+118. The east route has the earliest ETA but only one transferable kit. The south route has enough capacity but misses T+120. The distances are sums of straight-line Spatial legs and the ETA values are planning fixtures.
