
# Engineering Operations Dashboard

## Introduction

Both **Asterion Racing** cars experienced a reduction in power during the race. Engineers need to investigate fuel delivery under race load and understand the available evidence before recommending corrective action.

The **Engineering Operations** dashboard presents a recorded fuel-pump observation from the curated engineering data in the **AI Lakehouse**.

The Oracle AI Database provides the underlying telemetry measurements, allowing engineers to compare the dashboard with the original database records.

In this scene, you will investigate the recorded observation for car `01` on lap `46` and compare the fuel-pump temperature with its operating limit.

*Asterion video placeholder: Engineering Operations Dashboard.*

Estimated Time: **5 minutes**

### Objectives

In this scene, you will:

- Review the Asterion engineering incident.
- Identify the recorded car and lap.
- Inspect the fuel-pump measurements.
- Calculate the temperature deviation.
- Verify the dashboard measurements against the curated Oracle table.

## Task 1: Open Engineering Operations

![Asterion screenshot placeholder: Engineering Operations landing page showing the race incident](images/task-1-open-engineering-operations.png)

Open **Engineering Operations**:

1. Select **Engineering Operations** in the left sidebar.
2. Locate the incident heading **Power loss on both cars**.
3. Review the engineering investigation identifier:

    ```text
    ASTERION-R1 · Car 01 · Lap 46
    ```

Both cars experienced reduced power. The telemetry observation supplied for this investigation describes car `01` on lap `46`.

The engineering team will use this observation as a starting point for the investigation.

## Task 2: Review the lap-46 observation

![Asterion screenshot placeholder: Lap 46 observation showing the four fuel-pump measurements](images/task-2-lap-46-observation.png)

Locate **Lap 46 observation** and review the following measurements:

| Measurement | Recorded value |
| --- | --- |
| Pump temperature | 138 °C |
| Operating limit | 125 °C |
| Fuel pressure | 3.2 bar |
| Fuel flow | 74 L/h |

If the observation is not available:

1. Click **Open Transform Iceberg Data**.
2. Complete [Transform Iceberg Data](?lab=process-bronze-to-silver).
3. Return to **Engineering Operations**.
4. Click **Refresh**.

![Asterion screenshot placeholder: Engineering Operations showing the refreshed telemetry observation](images/task-2-refresh-lap-observation.png)

Compare the recorded pump temperature with its operating limit:

```text
138 °C - 125 °C = 13 °C
```

Confirm that the dashboard reports **13 °C above limit**.

**Note:** The temperature excursion is a recorded observation. It does not establish the mechanical cause of the power reduction.

## Task 3: Verify the dashboard measurements

Verify that the dashboard reflects the curated engineering data.

1. In the left sidebar, expand **Process**.
2. Select **Transform Iceberg Data**.
3. Click **Open SQL worksheet to inspect AIEL_PUMP_SOURCE**.
4. If prompted, sign in using the displayed `PG` database credentials.
5. Run the following query:

    ```sql
    SELECT case_id,
           car_id,
           lap_no,
           pump_temp_c,
           limit_c,
           pump_temp_c - limit_c AS delta_c,
           pressure_bar,
           flow_lph
    FROM pg.aiel_pump_source
    WHERE case_id = 'ASTERION-R1'
      AND car_id = '01'
      AND lap_no = 46;
    ```

![Asterion screenshot placeholder: SQL worksheet showing the canonical lap-46 measurements and temperature deviation](images/task-3-verify-dashboard-measurements.png)

6. Confirm that the query returns the same observation and measurements displayed on the dashboard.
7. Return to **Engineering Operations**.

The dashboard and SQL query provide two ways to inspect the same curated engineering data.

## Task 4: Explore the engineering investigation workspaces

![Asterion screenshot placeholder: Engineering Operations navigation cards for the investigation workspaces](images/task-4-engineering-investigation-workspaces.png)

Review the available engineering workspaces:

| Workspace | Purpose |
| --- | --- |
| Engineering evidence | Search engineering reports and supporting evidence |
| Simulation analysis | Compare prepared simulation measurements |
| Component discovery | Find components by engineering function |
| Engineering sourcing | Inspect component sourcing and engineering requirements |

These workspaces support different stages of the engineering investigation.

The next stage is to examine the available engineering evidence before drawing conclusions about the observed fuel-pump performance.

## Conclusion: Business Outcome

The Engineering Operations dashboard gives Asterion Racing a consistent starting point for investigating the race incident.

The AI Lakehouse makes curated telemetry available through the Oracle AI Database, allowing engineers to inspect the same observation through a dashboard or SQL.

The recorded temperature excursion establishes what happened on the measured lap. Further engineering evidence is needed to determine its cause and evaluate potential corrective actions.

For Asterion, this provides a traceable foundation for evidence-based engineering decisions.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
