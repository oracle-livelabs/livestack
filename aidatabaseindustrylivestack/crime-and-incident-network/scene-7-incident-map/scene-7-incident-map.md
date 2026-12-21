# Scene 7: Incident Map

## Introduction

The map adds approximate location context to authorised records. Its drawn markers can be fewer than all matching incidents.

Estimated Time: 8 minutes

![Conceptual spatial context](../images/spatial-context.png)

### Objectives

- Use category, area, status and time controls.
- Explain map precision and marker limits.
- Compare what the operator and regional accounts can see on the map.

## Task 1: Inspect the map

1. Select **Incident Map**. Read **Displayed map markers**, **Active incidents**, **Suburbs represented**, and **Priority markers**. With filters cleared, the Adelaide V3 operator example shows *2,500 of 21,532 matching records*.
2. The map draws the most recent **2,500** markers by default. Under **Markers to draw**, choose **All matching markers**, then select **Update map**. The cards reflect the previous view until you select **Update map**.
3. If a marker opens a detail, compare its approximate position with the source report's location wording.

## Task 2: Filter by patrol area

1. Under **Patrol area**, choose **Northern & Western Adelaide**, then select **Update map**. With no other filters and all matching markers selected, the Adelaide V3 operator example shows *8,883 of 8,883*.

    ![Adelaide V3 operator map filtered to Northern & Western Adelaide](../images/scene-7-map-northern-western.png)

2. Repeat with **Adelaide Central** and **Southern & Eastern Adelaide**. Change one more filter at a time (category, status, or month), selecting **Update map** after each change. Return **Patrol area** to **All authorised areas** when you finish.

## Task 3: Compare account scopes (optional)

1. In a private browser window, open the same demo and sign in with the **Northern analyst** login from **View Login Info → Environment Details**. With filters cleared, the map shows only Northern & Western Adelaide. At the default marker limit, the Adelaide V3 example shows *2,500 of 8,883*.
2. Try **Central analyst** and **Southern analyst** in separate private sessions. Return to the operator session before continuing. The account bounds the records available to map; changing a map filter does not expand that scope.

**Interpretation:** Each marker is an approximate synthetic location, not an address. Marker limits and clustering can reduce the number of drawn points. Nearby positions do not establish a common event or causal relationship.

## Continue

Use **Incident Explorer** to inspect original report detail with several search methods.

## Credits and Build Notes

- Author: Franco Ucci
- Contributors: Matt Kowalik, Kevin Lazarz, Teodor Lavric
- Last Updated: December 2026
