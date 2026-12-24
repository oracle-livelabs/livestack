
# Kit Orders & Fulfillment Flow

## Introduction

**Asterion Racing** needs to coordinate engineering component requirements, procurement orders, and logistics planning.

Procurement teams need to inspect order lines and quantities, application developers need JSON documents, and logistics teams need location context.

**Kit Orders & Fulfillment Flow** presents these perspectives using prepared data from the **AI Lakehouse**.

**Oracle JSON Relational Duality Views** expose relational order data as JSON documents, allowing applications and database users to work with the same underlying records.

**Oracle Spatial** provides geographic operations that can support route and distance analysis.

In this scene, you will inspect a synthetic draft procurement order from a later stage of the Asterion engineering scenario and compare its relational, JSON, and transfer-route views.

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Locate a draft engineering procurement order.
- Review its relational order details and component quantities.
- Inspect the same order through a JSON Relational Duality View.
- Compare relational order lines with nested JSON items.
- Review the order's geographic and transfer context.
- Distinguish procurement planning from actual delivery and engineering release.

## Task 1: Open Kit Orders & Fulfillment Flow

![Asterion screenshot placeholder: Sidebar navigation showing Serve Data and Kit Orders & Fulfillment Flow](images/task-1-open-kit-orders.png)

Open **Kit Orders & Fulfillment Flow**:

1. In the left sidebar, expand **Serve Data**.
2. Select **Kit Orders & Fulfillment Flow**.
3. Confirm that the page title is **Kit Orders & Fulfillment Flow**.
4. Review the order table and available status filters.

This page belongs to Serve Data because it presents curated procurement and fulfillment records prepared through the AI Lakehouse.

## Task 2: Select the draft kit order

Locate the draft procurement order:

1. Click **Find draft KIT-PO-204**.
2. Review the returned order record.

![Asterion screenshot placeholder: Filtered procurement order table showing KIT-PO-204](images/task-2-find-draft-kit-order.png)

3. Confirm the following order details:

    | Field | Expected value |
    | --- | --- |
    | Order # | KIT-PO-204 |
    | Requesting Engineering Team | Inspection Crew 2 |
    | Location | Columbus, OH |
    | Status | pending |
    | Items | 2 |
    | Fulfillment Facility | Engineering and Assembly |

4. Click the `KIT-PO-204` row to open its details.

**Note:** KIT-PO-204 is a synthetic draft procurement order representing a later planning snapshot in the Asterion engineering scenario. Its recorded status is `pending`.

The order contains two component line items. The Items column counts order lines rather than individual component units.

## Task 3: Review the relational order detail

![Asterion screenshot placeholder: Expanded KIT-PO-204 order showing the Relational tab and component line items](images/task-3-relational-order-detail.png)

Review the relational order detail:

1. Confirm that the **Relational** tab is selected.
2. Review the requesting engineering team and location.
3. Review the component line items.

    | Item # | Component | Category | Qty |
    | --- | --- | --- | ---: |
    | 407 | Velocityworks BRACKET-B | Pump Mounting | 5 |
    | 408 | Velocityworks Bench adapter series 9 | Inspection Equipment | 3 |

4. Locate the revised mounting bracket, **Velocityworks BRACKET-B**.
5. Record its item number and quantity.
6. Confirm that the two order lines represent eight component units in total.

The relational view presents order and component information in a familiar row-and-column format.

Procurement teams can use this information to verify the components and quantities associated with an order.

## Task 4: Compare the JSON Duality View

Select **JSON Duality View** to inspect the same procurement order as a JSON document.

![Asterion screenshot placeholder: JSON Duality View showing Source ORDERS_DV and the KIT-PO-204 JSON document](images/task-4-json-duality-document.png)

1. Confirm that the source is `ORDERS_DV`.
2. Review the **JSON Document** panel.
3. Locate the following order attributes:

    | JSON attribute | Expected value |
    | --- | --- |
    | `_id` | 204 |
    | `status` | pending |
    | `items` | Two nested items |

4. Locate the nested item with `itemId` equal to `407`.
5. Confirm that its attributes include:

    ```json
    {
      "itemId": 407,
      "productId": 1,
      "quantity": 5
    }
    ```

![Asterion screenshot placeholder: Nested JSON item showing itemId 407, productId 1, and quantity 5](images/task-4-verify-json-order-item.png)

6. Compare the item identifier and quantity with the BRACKET-B line in the **Relational** tab.
7. Review **SQL Executed** to see how the application retrieves the JSON document.

![Asterion screenshot placeholder: SQL Executed showing the query against ORDERS_DV](images/task-4-json-duality-sql.png)

8. Optionally click **Copy** to inspect the JSON document outside the application.

The `ORDERS_DV` JSON Relational Duality View exposes the order and its nested items as a JSON document using the underlying relational data.

**Note:** The JSON document identifies components through their product IDs. Component names and SKUs are not included in this view. Match the nested item to its relational counterpart using the item identifier.

The relational and JSON views represent the same underlying procurement order.

## Task 5: Review the transfer route

Select **Transfer Route** to inspect the geographic context associated with the order.

![Asterion screenshot placeholder: Transfer Route showing Engineering and Assembly and Inspection Crew 2](images/task-5-order-transfer-route.png)

1. Locate the **Center** marker for Engineering and Assembly in Dallas, Texas.
2. Locate the **Requesting Engineering Team** marker for Inspection Crew 2 in Columbus, Ohio.
3. Review the displayed distance, estimated travel time, and status.
4. If available, use **Driving Route** and **Arc Only** to compare the driving route with the schematic endpoint connection.

![Asterion screenshot placeholder: Order transfer route showing distance, travel time, and pending status](images/task-5-transfer-route-metrics.png)

Oracle Spatial can calculate route or endpoint-distance information using the recorded geographic locations.

When driving-route information is unavailable, the application can display a schematic connection and an endpoint-distance estimate.

**Note:** The displayed route connects the fulfillment facility and requesting team. It does not establish that a shipment has been dispatched or delivered.

For the separate proposed three-facility logistics sequence, open [Kit Logistics Map](?lab=kit-logistics-map).

That exercise shows the draft handoff plan connecting:

- Engineering and Assembly
- Inspection
- Circuit Receiving

The proposed logistics sequence is separate from the two-endpoint route displayed on this order page.

**Important:** A draft procurement order, estimated route, or planned inspection stop does not establish completed delivery, successful inspection, or final engineering release.

## Conclusion: Business Outcome

Kit Orders & Fulfillment Flow shows how Asterion Racing can use prepared procurement data across relational, JSON, and geographic views.

Bronze captures source order and component records. Silver standardizes identifiers and relationships. Gold provides curated procurement data for operational use.

Oracle JSON Relational Duality Views allow applications and database users to work with the same underlying order data through JSON and relational representations.

Oracle Spatial adds geographic context that can support logistics planning.

For Asterion, these capabilities help engineering, procurement, and logistics teams work from consistent order information while maintaining the distinction between planning and verified operational outcomes.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
