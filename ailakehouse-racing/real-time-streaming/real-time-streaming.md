# Real-Time Telemetry Streaming

## Introduction

Replay completed-race measurements into Kafka and land them through Oracle GoldenGate Stream Analytics.

Kafka holds the replayed telemetry envelope. GoldenGate Stream Analytics maps it into Autonomous Database. Oracle JSON_TABLE normalizes the payload on read and Gold classifies thermal limit and power reduction.

Estimated Time: **10 minutes**

### Objectives

- Open the streaming workspace
- Inspect the pipeline connections
- Verify the pipeline mapping
- Publish and match one event
- Start and stop live replay

## Prerequisites

Start the streaming Compose profile and configure the Stream Analytics browser URL and ADB wallet. The pipeline must be deployed before replay verification. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

<!-- VIDEO LOCATION
Capture: A walkthrough of real time streaming from the opening navigation through the final verification step.
-->

## Task 1 Open the streaming workspace

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-streaming-workspace.png
Capture: The Asterion streaming page with topic and producer controls.
-->

1. In **Ingest**, choose **Real-Time Streaming**.
2. Copy the configured Kafka topic and open Stream Analytics.

## Task 2 Inspect the pipeline connections

<!-- SCREENSHOT REQUIRED
File: images/task-2-inspect-the-pipeline-connections.png
Capture: The configured Kafka and ADB connections in Stream Analytics, with credentials excluded.
-->

1. Verify the Kafka connection uses the runtime broker, usually localhost:19092, and that the Asterion ADB connection points to the workshop schema.

## Task 3 Verify the pipeline mapping

<!-- SCREENSHOT REQUIRED
File: images/task-3-verify-the-pipeline-mapping.png
Capture: The deployed pipeline canvas with the Kafka source and Bronze target.
-->

1. Open the prepared **Asterion_Realtime_Telemetry_Pipeline**.
2. Verify that the JSON source includes event_id, payload and the replay timestamp observed_at.
3. Map them to EVENT_ID and PAYLOAD in BRONZE_TELEMETRY_STREAM.
4. The payload field contains JSON as text.
5. Oracle assigns the landing timestamp.
6. Validate and start the pipeline.

## Task 4 Publish and match one event

<!-- SCREENSHOT REQUIRED
File: images/task-4-publish-and-match-one-event.png
Capture: The newly published event ID in the ADB Bronze monitor.
-->

1. Back in Asterion, publish one event and copy its last-published ID.
2. Refresh status and Bronze events after processing.
3. Find the same ID and compare the car and measured temperature.

## Task 5 Start and stop live replay

<!-- SCREENSHOT REQUIRED
File: images/task-5-start-and-stop-live-replay.png
Capture: The same event ID and measured temperature in the Gold live telemetry view.
-->

1. Start replay and verify new rows arrive.
2. Stop replay, allow any in-flight event to land, and verify the producer is stopped.
3. Open **Serve Data → Thermal Event Monitoring**, select a landing window and refresh.
4. Find the event ID and check the coolant temperature and race limit in the served result.

## Conclusion and Business Outcome

A replayed event can be tracked from Kafka into a served thermal observation without changing the historical baseline.


### Compare replay scenarios

Stop the replay before selecting **Hot, wet and pit-cycle sessions** or **Heat excursions and recovery windows**. Publish a record and verify its newly assigned event ID in Bronze. The default **Original completed race** remains available for the two-car investigation.
