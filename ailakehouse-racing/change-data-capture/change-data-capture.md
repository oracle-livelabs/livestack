
# Change Data Capture Ingest

## Introduction

**Asterion Racing** manages customer accounts and other business records in operational source systems. Changes to these records need to reach the **AI Lakehouse** so that downstream applications and analytics can work with current information.

Without change data capture (CDC), new customer records and account changes may not become available until the next batch load.

**Oracle GoldenGate** captures committed changes from operational databases and replicates them to target systems. **Oracle GoldenGate Studio** provides an interface for configuring, starting, and monitoring replication pipelines.

In this scene, you will review a prepared CDC pipeline, start replication, insert a customer record into a NetSuite-style source database, and verify that the record reaches the Bronze layer.

*Asterion video placeholder: Change Data Capture.*

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Review a prepared Oracle GoldenGate CDC pipeline.
- Identify the operational source and Bronze target tables.
- Start the replication pipeline and review its runtime status.
- Insert a customer record into the source database.
- Verify that the same record reaches the Bronze layer.
- See how CDC keeps lakehouse data current.

## Task 1: Open the Change Data Capture demo

![Asterion screenshot placeholder: Sidebar navigation showing Ingest and Change Data Capture](images/task-1-open-change-data-capture.png)

Open the **Change Data Capture** demo:

1. In the left sidebar, expand **Ingest**.
2. Select **Change Data Capture (GoldenGate Studio)**.
3. Confirm that the page title is **Change Data Capture**.

This scene demonstrates how committed changes in an operational database can be replicated into the Bronze layer of the AI Lakehouse.

## Task 2: Review GoldenGate access and CDC readiness

![Asterion screenshot placeholder: Change Data Capture page showing GoldenGate access and CDC readiness cards](images/task-2-goldengate-access-and-readiness.png)

Review GoldenGate access and CDC readiness:

1. Locate **Login information** on the Change Data Capture page.
2. Click **Open GoldenGate** to open Oracle GoldenGate Studio in a new browser tab.
3. Sign in using the displayed username and password.
4. Return to the LiveStack page and review the following readiness indicators:

    | Indicator | Expected status |
    | --- | --- |
    | NetSuite Source DB | Ready |
    | Oracle GoldenGate Studio Free | Ready |
    | ADB Bronze Customer Mirror | Ready |
    | CDC Flow | Ready or Pending |

If **CDC Flow** shows **Pending**, the replication pipeline may not yet be running. Continue to the next tasks.

## Task 3: Review the source-to-Bronze CDC configuration

![Asterion screenshot placeholder: GoldenGate Studio CDC configuration showing source, target, and baseline counts](images/task-3-review-cdc-configuration.png)

Review the **GoldenGate Studio CDC Configuration**:

1. Confirm the source and target tables:

    | Configuration | Value |
    | --- | --- |
    | Source Table | `NETSUITE.CUSTOMERS` |
    | Target Table | `PG.BRONZE_NETSUITE_CUSTOMERS` |
    | Replication key | `SOURCE_CUSTOMER_ID` |

2. Review the **Extract** and **Replicat** information.

    - Extract captures committed changes from the source database.
    - Replicat applies the captured changes to the target database.

3. Review **Source Rows** and **Bronze Rows**.
4. Record the starting row counts for both tables.
5. Confirm that the baseline status shows **Baseline Synced**.

The baseline represents the customer records available before new changes are introduced.

**Note:** The initial row counts may vary if the exercise has already been performed. A clean baseline contains 24 customer records.

## Task 4: Start the prepared CDC pipeline

Start the prepared replication pipeline in Oracle GoldenGate Studio:

1. Return to the Oracle GoldenGate Studio browser tab.
2. Select **Pipelines**.
3. Open the prepared pipeline:

    ```text
    PeakGear_NetSuite_Customers_CDC
    ```

![Asterion screenshot placeholder: GoldenGate Studio Pipelines page showing the prepared CDC pipeline](images/task-4-goldengate-pipeline-list.png)

**Note:** Asterion retains the original Gen2 pipeline name. Do not create a new pipeline.

4. Review the pipeline details.
5. Click **Start** if the pipeline is not already running.

![Asterion screenshot placeholder: GoldenGate Studio pipeline details showing the Start button](images/task-4-start-cdc-pipeline.png)

6. Wait for the pipeline status to show **RUNNING**.

![Asterion screenshot placeholder: GoldenGate Studio Pipelines page showing the running CDC pipeline](images/task-4-pipeline-running-list.png)

7. Open the **Runtime** view and confirm that the Extract and Replicat processes are running.

![Asterion screenshot placeholder: GoldenGate Studio Runtime view showing Extract and Replicat processes](images/task-4-pipeline-running-runtime.png)

8. Return to the LiveStack page.
9. Wait for **CDC Flow** to show **Ready**.

If the pipeline is already running, leave it running and continue.

The running Extract and Replicat processes indicate that the replication pipeline is active. In the next task, you will verify that an actual source change reaches the target.

## Task 5: Insert a customer record

![Asterion screenshot placeholder: Simulate Customer Changes panel showing CDC Flow ready and Insert Customer enabled](images/task-5-insert-customer-change.png)

Insert a new customer record into the operational source database:

1. Locate **Simulate Customer Changes**.
2. Confirm that **CDC Flow** shows **Ready**.
3. Click **Insert Customer**.
4. Wait for the application to display the result.
5. Locate the newly inserted customer in the **Source** panel.
6. Record the customer ID, account tier, and email address.

The generated customer ID begins with `CDC_DEMO_`.

The application inserts and commits the customer record in the NetSuite-style source database. Oracle GoldenGate captures the committed change for replication to the Bronze target.

## Task 6: Verify the Bronze customer mirror

![Asterion screenshot placeholder: Source and Bronze Mirror panels showing the matching customer record](images/task-6-verify-bronze-mirror.png)

Verify that the inserted customer record reaches the Bronze layer:

1. Locate the new customer in the **Source** panel.
2. Find the same customer ID in the **Bronze Mirror** panel.
3. Compare the following values:

    - Customer ID
    - Customer name
    - Account tier
    - Email address

4. Confirm that the application reports **Replicated**.
5. Compare the current source and Bronze row counts with the counts recorded in Task 3.

For a clean baseline, one successful insert produces the following result:

| Measurement | Before insert | After replication |
| --- | ---: | ---: |
| Source Rows | 24 | 25 |
| Bronze Rows | 24 | 25 |

**Note:** Your row counts may differ if the exercise has already been performed. The important result is that the new customer appears in both tables with matching values and that both row counts increase by one.

If replication shows **Pending**, allow time for the page to refresh and check the same customer ID again. Review the GoldenGate runtime status if the record does not appear.

A running pipeline alone does not establish that a specific change reached the target. Comparing the customer ID and its values provides evidence that the record is available in Bronze.

Use **Clear Demo Rows** only if you need to reset the exercise. After clearing the demo records, verify the source and Bronze row counts.

## Conclusion: Business Outcome

Change data capture helps Asterion Racing keep operational data current without waiting for the next batch-loading cycle.

Oracle GoldenGate captures committed changes from the operational source database and replicates them into the AI Lakehouse Bronze layer.

Bronze preserves the source records. Silver processing can standardize and validate them, while Gold data products can support customer analytics, operational reporting, applications, and AI experiences.

The same CDC approach can be applied to other operational datasets, including procurement records, component inventory, supplier information, and engineering changes.

For Asterion, CDC reduces the delay between an operational change and the availability of that data for business use.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026