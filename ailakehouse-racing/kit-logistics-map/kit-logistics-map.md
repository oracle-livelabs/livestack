
# Kit Logistics Map

## Introduction

**Asterion Racing** needs to coordinate component inventory, engineering facilities, inspection sites, and circuit receiving locations.

Knowing that a component is available somewhere in the logistics network is not enough. Logistics teams also need to understand where inventory is located, how much facility capacity is being used, and how components may move between sites.

**Kit Logistics Map** presents this location and operational context as a Serve Data experience in the **AI Lakehouse**.

**Oracle Spatial** supports the storage and processing of geographic data alongside operational records. H3 density grids provide an additional way to visualize the geographic concentration of requesting teams.

In this scene, you will compare engineering facilities, explore spatial layers, and review a proposed kit logistics plan.

*Asterion video placeholder: Kit Logistics Map.*

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Review inventory and capacity across engineering facilities.
- Explore facility locations, transfer routes, and service zones.
- Compare requesting-team density and regional demand.
- Review the proposed logistics route for a draft procurement order.
- See how location data supports logistics planning.

## Task 1: Open Kit Logistics Map

![Asterion screenshot placeholder: Sidebar navigation showing Serve Data and Kit Logistics Map](images/task-1-open-kit-logistics-map.png)

Open **Kit Logistics Map**:

1. In the left sidebar, expand **Serve Data**.
2. Select **Kit Logistics Map**.
3. Confirm that the page title is **Kit Logistics Map**.

![Asterion screenshot placeholder: Kit Logistics Map showing summary cards and engineering facility locations](images/task-1-kit-logistics-overview.png)

This page belongs to Serve Data. It combines location and operational data prepared through the AI Lakehouse.

## Task 2: Review engineering facility capacity

![Asterion screenshot placeholder: Engineering Facilities table showing inventory, open orders, and facility load](images/task-2-engineering-facilities.png)

Review the summary cards at the top of the page:

- **Active Sites**
- **Units on hand**
- **Open procurement orders**
- **Reorder alerts returned (up to 50)**

Compare two engineering facilities:

1. Scroll to **Engineering Facilities**.
2. Locate **Engineering and Assembly** in Dallas, Texas.
3. Locate **Inspection** in San Diego, California.
4. Compare the following values for both facilities:

    | Measurement | Description |
    | --- | --- |
    | Components | Distinct components with positive inventory |
    | Inventory | Total units on hand |
    | Pending | Open procurement orders assigned to the facility |
    | Load | Percentage of facility capacity occupied by inventory |

5. Locate both facilities on the map.
6. Click their markers to review the facility details.

![Asterion screenshot placeholder: Inspection facility marker showing inventory, pending orders, and load](images/task-2-inspection-facility-details.png)

The facility table combines inventory, open procurement orders, and capacity utilization. Logistics teams can use these measurements to compare operational conditions across sites.

**Note:** Pending represents open procurement orders, not the number of components awaiting transfer. Sample values may change after data refreshes or rebuilds.

## Task 3: Explore the spatial layers

![Asterion screenshot placeholder: Kit Logistics Map showing available Map Layers controls](images/task-3-spatial-layer-controls.png)

Use **Map Layers** to explore the available spatial overlays:

| Layer | Description |
| --- | --- |
| Engineering facilities | Locations of engineering and logistics facilities |
| Transfer Routes | Shipment connections and proposed logistics routes |
| Service Zones | Illustrative service coverage around facilities |
| Requesting team locations | Geographic locations of teams requesting components |
| H3 Density Grid | Geographic concentration of requesting-team locations |
| Regional demand index | Regional planning and demand indicators |

Explore the service coverage and requesting-team locations:

1. Enable **Service Zones**.
2. Hover over a service zone to review its facility, service tier, radius, and delivery hours.
3. Enable **Requesting team locations**.
4. Review the distribution of requesting teams around the facilities.
5. Enable **H3 Density Grid**.
6. Hover over a hexagonal cell and review its requesting-team count and relative density.

![Asterion screenshot placeholder: Requesting team locations and H3 density grid](images/task-3-h3-team-density.png)

7. Enable **Regional demand index**.
8. Hover over a shaded region and review its demand index.

![Asterion screenshot placeholder: Regional demand index overlay and region details](images/task-3-regional-demand-index.png)

The H3 grid groups requesting-team locations into geographic cells. The regional demand index represents a separate planning indicator.

**Note:** A higher H3 density indicates more requesting-team locations in a cell. It does not necessarily indicate higher component demand or shipment volume.

Oracle Spatial supports the geographic data stored in the Oracle AI Database. The application uses this data to render map overlays, while the H3 density grid is calculated in the browser.

## Task 4: Review the proposed kit logistics route

Asterion's draft procurement order `KIT-PO-204` includes a proposed logistics sequence connecting engineering, inspection, and circuit receiving facilities.

1. Enable **Engineering facilities** and **Transfer Routes**.
2. Disable other layers if necessary to make the route easier to identify.
3. Locate the dashed route connecting:

    - Engineering and Assembly
    - Inspection
    - Circuit Receiving

4. Hover over the dashed route.
5. Confirm that the route is identified as **Draft KIT-PO-204**.

![Asterion screenshot placeholder: Draft KIT-PO-204 logistics route connecting the three facilities](images/task-4-draft-kit-logistics-route.png)

6. Review the facility locations and consider the proposed sequence of component handoffs.

The route represents a synthetic logistics planning snapshot for a later stage of the engineering and procurement scenario.

The displayed connections identify the proposed sequence of facilities. They do not represent a calculated road itinerary.

**Important:** The draft logistics route does not establish that components have been transferred, inspected, received, or released for engineering use.

The proposed route provides location context for logistics planning. Actual movement and engineering release require separate operational and inspection evidence.

## Conclusion: Business Outcome

Kit Logistics Map shows how Asterion Racing can combine geographic and operational data to support engineering logistics decisions.

Bronze captures source records, inventory snapshots, and location data. Silver standardizes business identifiers and relationships. Gold provides curated operational and geographic data for logistics analysis.

Oracle Spatial supports geographic data storage and processing in the Oracle AI Database, while map visualization and H3 density grids help users explore location patterns.

For Asterion, these capabilities help logistics teams compare facility inventory, review capacity utilization, identify regional patterns, and understand proposed component handoffs.

The map provides planning context without replacing the operational evidence required to confirm delivery, inspection, or engineering release.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
