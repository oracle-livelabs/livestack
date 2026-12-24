
# Ask Your Data

## Introduction

Asterion engineers need answers about simulation results, component availability, and engineering requirements without waiting for a new report. When comparing cooling designs, engineers must determine which designs satisfy the thermal limit before considering the additional mass.

**Ask Your Data** lets engineers ask these questions in plain language and review the SQL behind database-backed answers. It is a data question interface, not a general-purpose chatbot.

**Oracle Select AI** in the **Oracle AI Database** translates natural-language questions into SQL against prepared data in the **AI Lakehouse**.

In this scene, you will compare cooling designs using simulation measurements and inspect the generated SQL behind your analysis.

*Asterion video placeholder: Ask Your Data.*

Estimated Time: **10 minutes**

### Objectives

In this scene, you will:

- Ask an engineering question about Asterion simulation data.
- Review the available response modes.
- Inspect and execute the generated SQL.
- Compare thermally eligible designs by added mass.
- See how prepared lakehouse data supports engineering decisions.

## Task 1: Open Ask Your Data

![Asterion screenshot placeholder: Sidebar navigation showing Serve AI and Ask Your Data](images/task-1-open-ask-your-data.png)

Open **Ask Your Data**:

1. In the left sidebar, expand **Serve AI**.
2. Select **Ask Your Data**.
3. Confirm that the page title is **Ask Your Data**.

This page belongs to Serve AI. It provides natural-language access to data that has been prepared for analysis through the AI Lakehouse.

## Task 2: Review the runtime and question options

![Asterion screenshot placeholder: Ask Your Data runtime profile, response modes, and suggested questions](images/task-2-runtime-and-examples.png)

Review the runtime and question options:

1. Review the active **Oracle Select AI** profile.
2. Review the available modes: **Narrate**, **Chat**, **Show SQL**, and **Run SQL**.

    | Mode | Description |
    | --- | --- |
    | Narrate | Returns a natural-language answer based on database query results. |
    | Chat | Returns a conversational response from the language model. |
    | Show SQL | Displays the generated SQL for review. |
    | Run SQL | Executes the generated SQL and returns the query results. |

3. Select **Show SQL** under **Mode for the next question**.
4. Review the suggested questions and locate **Simulation evidence**.

These modes allow engineers to obtain answers, inspect generated SQL, or review the underlying query results.

## Task 3: Compare cooling designs and inspect the SQL

Ask an engineering question about the simulation results and inspect the generated SQL:

1. Select **Simulation evidence** and edit the question:

    ```text
    How close does each design come to the thermal limit, how much mass does it add in kilograms, and which simulation supports each figure?
    ```

2. Click **Send · Show SQL**.
3. Under **Inspect generated SQL**, review the generated statement.

![Asterion screenshot placeholder: Simulation evidence question and generated SQL](images/task-3-simulation-generated-sql.png)

4. Confirm that the query retrieves the simulation measurements from `AIEL_SIMS`, including the following columns:

    | Column | Description |
    | --- | --- |
    | `DESIGN` | Cooling design alternative |
    | `PEAK_PCT` | Peak temperature as a percentage of the thermal limit |
    | `ADDED_KG` | Added mass in kilograms |
    | `SOURCE_ID` | Supporting simulation identifier |

5. Click **Run this query**.
6. Review the measurements for `SIM-A`, `SIM-B`, and `SIM-C`.

![Asterion screenshot placeholder: Executed simulation query showing thermal measurements, added mass, and source identifiers](images/task-3-simulation-query-results.png)

7. Identify which designs satisfy the thermal limit.
8. Compare the added mass of the thermally eligible designs.
9. Use the **Design selection** suggested question to cross-check your findings.

    > **Note:** A design must satisfy the thermal limit before its added mass is considered. Exclude designs that exceed 100% of the thermal limit.

10. If the generated SQL compares added mass without first establishing thermal eligibility, use **Reuse question** to clarify the requirement and inspect the revised SQL.
11. Use **Inspect simulation measurements** to verify the difference in added mass between the eligible designs.

The simulation measurements and their source identifiers provide the evidence needed to support an engineering recommendation.

## Conclusion: Business Outcome

Ask Your Data shows how Asterion can make prepared lakehouse data accessible to engineers without hiding how database-backed answers are produced.

**Oracle Select AI** enables engineers to ask questions in plain language, inspect generated SQL, and review the underlying simulation measurements.

For Asterion, this shortens the path from an engineering question to an evidence-based recommendation. Engineers can compare design alternatives using thermal eligibility, added mass, and traceable simulation evidence.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
