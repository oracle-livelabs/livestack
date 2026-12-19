# Kit Orders and Fulfillment Flow

## Introduction

Choose **Kit Orders & Fulfillment Flow** under **Serve Data**. Select KIT-PO-204 and identify its supplier and draft status.. Each activity uses the Asterion workspace and its connected Oracle services.

The relational API computes the order total from line quantities and costs. JSON Relational Duality exposes the same underlying lines and route as a nested document.

Estimated Time: **10 minutes**

### Objectives

- Open the kit order workspace
- Review relational order details
- Compare JSON Relational Duality
- Review the transfer route

## Prerequisites

Use the provisioned Asterion LiveStack with the shared racing seed data loaded. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

## Task 1 Open the kit order workspace

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-kit-order-workspace.png
Capture: The selected KIT-PO-204 draft order.
-->

1. Choose **Kit Orders & Fulfillment Flow** under **Serve Data**.
2. Select KIT-PO-204 and identify its supplier and draft status.

## Task 2 Review relational order details

<!-- SCREENSHOT REQUIRED
File: images/task-2-review-relational-order-details.png
Capture: The four cost rows and the calculated order total.
-->

1. Check the four cost lines and verify that they extend to $26,000.
2. Compare planned receipt at T+114 with the T+120 deadline.

## Task 3 Compare JSON Relational Duality

<!-- SCREENSHOT REQUIRED
File: images/task-3-compare-json-relational-duality.png
Capture: The JSON Duality document showing the order identifier and nested lines.
-->

1. Open **JSON Duality View**.
2. Locate the order identifier, supplier, nested cost lines and route.
3. Copy the JSON and compare line quantities with the relational view.

## Task 4 Review the transfer route

<!-- SCREENSHOT REQUIRED
File: images/task-4-review-the-transfer-route.png
Capture: The transfer route linking assembly, inspection and the circuit.
-->

1. Open **Transfer route**.
2. Select the three markers in order and compare their milestone and planned times with the table.
3. Confirm that the final stop is circuit receiving.

## Conclusion and Business Outcome

Teams can reconcile the proposed commitment and distinguish planned arrival, updated supplier projection and actual physical readiness.

