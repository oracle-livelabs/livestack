# LiveStack Configuration

## Introduction

Asterion uses database, streaming, and AI services across its workshop exercises. Before investigating an empty result, check the active connection and whether the required data is available.

Use LiveStack Configuration to inspect service readiness and choose the maintenance action appropriate to the reservation.

Estimated Time: **5 minutes**

### Objectives

In this scene, you will:

- Check database and service connections.
- Verify the demo baseline.
- Identify when a warehouse load or conversation reset is needed.

## Task 1: Check LiveStack Configuration

![Asterion screenshot placeholder — Active database and LiveStack service status](images/placeholder-asterion-task-1-1.png)

1. Open **LiveStack Admin → LiveStack Configuration**.

2. Check the active Autonomous Database service and connected user. Use the **PG** sign-in details here when a Data Studio exercise asks for them.

3. Review GoldenGate Stream Analytics and OCI GenAI connectivity for exercises that use those services.

## Task 2: Verify the demo baseline

Use a preparation or recovery reservation for maintenance that refreshes shared data.

![Asterion screenshot placeholder — Demo Maintenance baseline readiness and refresh](images/placeholder-asterion-task-2-1.png)

1. Open **Demo Maintenance** and review the current baseline status.

2. When a baseline refresh is required for this reservation, use **Verify & Refresh Demo** or **Load Demo Data**, according to the label shown.

3. Inspect the completion result and the reported data counts. Keep the job identifier and diagnostic if the refresh fails.

**Note:** A healthy connection and a populated dataset are separate checks. Verify both for the exercise you plan to run.

## Task 3: Check whether the full warehouse load is needed

The standard baseline supports the prepared walkthrough. The full CSV-backed warehouse load is a separate maintenance operation.

1. Inspect the warehouse load status and determine whether your assigned activity needs the full dataset.

2. If it does, run the optional full load in the preparation reservation and check its completion status before querying the data.

## Task 4: Reset a conversation only for a replay

![Asterion screenshot placeholder — Conversation state before a clean sourcing replay](images/placeholder-asterion-task-4-1.png)

1. For a fresh sourcing conversation, open **Engineering Sourcing Assistant** and check which conversation is active.

2. Clear the conversation only when you intend to replay that exchange. Start a fresh question and verify that it begins a new conversation.

## Conclusion: Business Outcome

Asterion can distinguish a service connection issue from missing baseline data or an old conversation. Choosing the appropriate operation keeps a workshop reservation ready for engineering work.

## Acknowledgements
