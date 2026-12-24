# Foundation Event Path (75 Minutes)

## Introduction

The **Asterion Racing AI Lakehouse** workshop covers engineering, procurement, and logistics. This 75-minute path follows one engineering investigation through selected workshop exercises.

Both Asterion cars experienced reduced power during the race. Start with the fuel-pump observation from car `01` on lap `46`. Prepare the telemetry, check the measurements against the engineering report, and compare cooling-design simulations. Use that evidence to recommend a design for sourcing and identify the inspections it requires.

Estimated Time: **75 minutes**

### Objectives

In this learning path, you will:

- Run a prepared Apache Iceberg transformation and verify the fuel-pump measurements.
- Use AI Assist to create a reusable Oracle view that calculates the temperature deviation.
- Use Oracle AI Vector Search to find the engineering report and verify the source evidence.
- Use Oracle Select AI to compare cooling designs by thermal eligibility and added mass.
- Inspect the Oracle Select AI Agent tool call that retrieves the required component, inspections, and test plan.

## Prerequisites

Complete [Get Started](?lab=getstarted) and launch the Asterion Racing application from your assigned LiveLabs reservation.

Use the `PG` database credentials provided by the application when accessing Oracle Data Studio, Data Transforms, and the SQL worksheet.

## Demo Flow

| Time | Lab | Focus |
| ---: | --- | --- |
| 10 minutes | **Open the engineering investigation** · [Engineering Operations Dashboard](?lab=operations-dashboard) | Open **Engineering Operations**. Under **Power loss on both cars**, locate **Lap 46 observation** and identify the case, car, and lap. If the curated observation is unavailable, continue to the transformation exercise. |
| 30 minutes | **Transform the telemetry and create a view** · [Transform Iceberg Data](?lab=process-bronze-to-silver) and [Data Catalog and AI Table Explain](?lab=data-catalog) | Run `wf_f1_pump_telemetry` and verify the curated measurements in `PG.AIEL_PUMP_SOURCE`. In Data Studio, use AI Assist to review the calculation `PUMP_TEMP_C - LIMIT_C`, name the result `DELTA_C`, and create `PG.AIEL_PUMP_LAPS`. |
| 20 minutes | **Check the report and compare simulations** · [Engineering Evidence Search](?lab=thermal-event-monitoring) and [Ask Your Data](?lab=ask-your-data) | Retrieve `ENG-RPT-01` and open the source report. Check the recorded temperature, pressure, and flow. Use Oracle Select AI to inspect and run the generated SQL. Identify which designs meet the thermal limit, then compare their added mass. |
| 10 minutes | **Recommend a design for sourcing** · [Racing Operations Agents](?lab=racing-operations-agents) | State your recommendation and cite the supporting simulation IDs. Use the **Engineering Sourcing Assistant** to find the required component, inspections, and test plan. Check the recorded tool input and output, then compare the requirements with the specification and test plan. |
| 5 minutes | **Confirm the lap-46 result** · [Data Catalog and AI Table Explain](?lab=data-catalog), Task 6 | Run the verification query against your existing `PG.AIEL_PUMP_LAPS` view. For `ASTERION-R1`, car `01`, lap `46`, confirm that 138 °C exceeds the 125 °C limit by 13 °C. Keep the view in your reservation for later analysis. |

## Conclusion: Business Outcome

You traced a fuel-pump observation from Apache Iceberg to a reusable Oracle view and checked the measurements against the engineering report. The report records what engineers observed and leaves the mechanical cause open.

The simulation results support a design recommendation for sourcing. The specification and test plan identify the required component and checks. Human engineering release requires accepted physical inspection results for each completed kit.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Last Updated By/Date** - Ley Sylvester December 2026