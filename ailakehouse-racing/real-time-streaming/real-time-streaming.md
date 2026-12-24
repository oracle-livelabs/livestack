
# Real-Time Streaming Ingest

## Introduction

**Asterion Racing** needs early visibility into changing component requirements across its engineering, procurement, and logistics operations.

Real-time streaming captures demand signals as they occur and makes them available in the **Bronze** layer of the **AI Lakehouse**.

Apache Kafka carries the generated events to **Oracle GoldenGate Stream Analytics**, which processes the events through a prepared streaming pipeline and writes them to an Oracle AI Database table.

In this scene, you will start a synthetic component demand-signal stream, monitor the generated events, and verify that a specific event reaches Bronze.

The captured signals can later support component demand analysis, procurement planning, inventory decisions, and AI experiences.

*Asterion video placeholder: Real-Time Streaming Ingest.*

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Review a prepared real-time streaming pipeline.
- Identify the Kafka source and Bronze target.
- Start and stop a component demand-signal stream.
- Monitor generated events and Bronze ingestion.
- Verify that a specific event reaches the AI Lakehouse.

## Task 1: Open the Real-Time Streaming demo

![Asterion screenshot placeholder: Sidebar navigation showing Ingest and Real-Time Streaming](images/task-1-open-real-time-streaming.png)

Open the **Real-Time Streaming** demo:

1. In the left sidebar, expand **Ingest**.
2. Select **Real-Time Streaming**.
3. Confirm that the page title is **Real-Time Streaming**.

This scene demonstrates how component demand signals enter the Bronze layer before subsequent processing and enrichment.

## Task 2: Review GoldenGate Stream Analytics access

![Asterion screenshot placeholder: Real-Time Streaming page showing OSA access and readiness indicators](images/task-2-osa-access-and-status.png)

Review GoldenGate Stream Analytics access:

1. Locate **Login information**.
2. Click **Open OSA** to open Oracle GoldenGate Stream Analytics in a new browser tab.
3. Sign in using the displayed username and password.
4. Locate the prepared streaming pipeline:

    ```text
    PeakGear_Realtime_Demand_Pipeline
    ```

5. Review the pipeline and confirm that it is published and running.

![Asterion screenshot placeholder: Prepared GoldenGate Stream Analytics demand-signal pipeline](images/task-2-review-osa-pipeline.png)

6. Return to the LiveStack page.
7. Review the following readiness indicators:

    | Indicator | Expected status |
    | --- | --- |
    | Signal Generator | Ready |
    | GoldenGate Stream Analytics | Ready |
    | AI Lakehouse Bronze Target | Ready |
    | OSA Pipeline | Ready or Pending |

The signal generator can be ready even when it is stopped. GoldenGate Stream Analytics readiness confirms connectivity but does not independently establish that the prepared pipeline is running.

**Note:** The streaming pipeline is already prepared for this exercise. Do not create or modify the pipeline.

## Task 3: Confirm the Kafka-to-Bronze pipeline configuration

![Asterion screenshot placeholder: OSA Pipeline Inputs showing Kafka topic, ADB connection, and Bronze target](images/task-3-pipeline-inputs.png)

Review **OSA Pipeline Inputs**:

| Configuration | Value |
| --- | --- |
| Kafka Bootstrap | `localhost:19092` |
| Kafka Topic | `peakgear.demand.signals.raw` |
| ADB Connection | `PeakGear_ADB` |
| Target Table | `PG.BRONZE_DEMAND_SIGNALS` |

1. Confirm the Kafka bootstrap and topic values.
2. Confirm the ADB connection.
3. Confirm the Bronze target table.
4. Select **OSA pipeline has been created** after confirming the prepared pipeline in GoldenGate Stream Analytics.

The confirmation enables the generator controls when the required services are available.

**Note:** Asterion retains the original Gen2 technical identifiers. The Kafka bootstrap address is used internally by the streaming services.

5. Review and record the current **Events Produced** and **Lakehouse Rows** counts before starting the stream.

Existing Bronze rows may be present if the exercise has already been performed.

## Task 4: Start the live component demand-signal stream

![Asterion screenshot placeholder: Generator Control section showing Prepare Topic and Start Stream](images/task-4-start-stream.png)

Start the component demand-signal stream:

1. Locate **Generator Control**.
2. Click **Prepare Topic** to confirm that the Kafka topic is available.
3. Click **Start Stream**.
4. Confirm that the generator status changes to **Running**.
5. Allow the stream to run until several events have been generated.

![Asterion screenshot placeholder: Running signal generator showing event and Bronze ingestion counters](images/task-4-stream-running.png)

6. Review the streaming metrics:

    | Metric | Description |
    | --- | --- |
    | Events Produced | Successful Kafka sends recorded by the current generator process |
    | Lakehouse Rows | Live signal records currently stored in Bronze |
    | Last Produced | Observation timestamp of the most recently generated and successfully sent event |
    | Last Loaded | Most recent database creation timestamp for the live Bronze records |

7. Observe how the counters change as events are produced and loaded.
8. Scroll to **Recent Demand Signals**.

![Asterion screenshot placeholder: Recent synthetic engineering and procurement demand signals](images/task-4-recent-demand-signals.png)

9. Locate a recently generated event with an identifier beginning with `LIVE-`.
10. Record its signal ID, message, region, and displayed score.

The generated signals may reference engineering components such as fuel-pump assemblies, mounting brackets, temperature probes, or leak-test fixtures.

11. Click **Stop** to stop generating new events.
12. Allow time for in-flight events to reach Bronze.

**Note:** Stopping the generator does not stop the GoldenGate Stream Analytics pipeline or remove previously generated events.

## Task 5: Verify the Bronze demand signals

The **Recent Demand Signals** panel shows events successfully sent by the generator. Verify that the selected event has also reached the Oracle Bronze table.

1. Confirm that **AI Lakehouse Bronze Target** shows **Ready**.
2. Open a SQL worksheet using the `PG` database account.
3. Run the following query to inspect recently loaded live signals:

    ```sql
    SELECT signal_id,
           observed_at,
           created_at,
           region,
           signal_text,
           criticality_score
    FROM pg.bronze_demand_signals
    WHERE signal_id LIKE 'LIVE-%'
    ORDER BY created_at DESC
    FETCH FIRST 10 ROWS ONLY;
    ```

![Asterion screenshot placeholder: SQL worksheet showing recently loaded live component demand signals](images/task-5-monitor-bronze-events.png)

4. Locate the event identifier recorded in Task 4.
5. Run the following query, replacing the example identifier with your recorded signal ID:

    ```sql
    SELECT signal_id,
           observed_at,
           created_at,
           source_system,
           platform,
           region,
           signal_text,
           criticality_score,
           product_hints,
           topic_tags
    FROM pg.bronze_demand_signals
    WHERE signal_id = 'YOUR_LIVE_SIGNAL_ID';
    ```

6. Confirm that the query returns one matching row.
7. Compare its signal text, region, and score with the generated event.

![Asterion screenshot placeholder: Verified Bronze record matching the selected live demand-signal identifier](images/task-5-verify-live-signal.png)

8. Review the component references in `PRODUCT_HINTS` and the associated `TOPIC_TAGS`.

These fields preserve source information that can be standardized and enriched during subsequent processing.

**Note:** Events Produced and Lakehouse Rows may differ because of earlier runs, generator restarts, or ingestion delays. Matching counters alone do not establish that a particular event reached Bronze. Verifying the same signal ID provides direct evidence of arrival.

Use **Clear Live Rows** only when you need to reset the exercise. Stop the generator first and allow in-flight events to arrive.

This action removes all `LIVE-` records from the Bronze target, including records from earlier runs. It does not clear Kafka or reset the generator's event counter.

## Conclusion: Business Outcome

Real-time streaming gives Asterion Racing earlier visibility into changing component requirements and operational demand.

Apache Kafka carries the generated events, while Oracle GoldenGate Stream Analytics processes the events through the prepared streaming pipeline into the AI Lakehouse.

Bronze preserves the source-shaped signals. Silver processing can standardize component references, validate records, and enrich the signals. Gold data products can then support demand analysis, procurement planning, inventory management, and AI agents.

For Asterion, streaming reduces the delay between a new operational signal and its availability for business analysis.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
