# Ask Your Data

## Introduction

In **Serve AI**, select **Ask Your Data**. Each activity uses the Asterion workspace and its connected Oracle services.

Select AI uses the configured OCI GenAI profile and racing object list to generate SQL and explain results. The Run SQL action checks generated statements, executes the displayed query in a read-only transaction and returns up to 200 rows.

Estimated Time: **8 minutes**

### Objectives

- Open Ask Your Data
- Review actions and suggested questions
- Ask and inspect SQL
- Compare ways to inspect the response

## Prerequisites

The Asterion schema needs an enabled Select AI profile. See the deployment guide for `npm run setup:ai`. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

<!-- VIDEO LOCATION
Capture: A walkthrough of ask your data from the opening navigation through the final verification step.
-->

## Task 1 Open Ask Your Data

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-ask-your-data.png
Capture: Ask Your Data showing the enabled Asterion profile.
-->

1. In **Serve AI**, select **Ask Your Data**.
2. Confirm the racing Select AI profile is shown as enabled.

## Task 2 Review actions and suggested questions

<!-- SCREENSHOT REQUIRED
File: images/task-2-review-actions-and-suggested-questions.png
Capture: The action selector and selected peak-temperature question.
-->

1. Inspect the available actions.
2. Select the suggested question about peak coolant temperature for each car.

## Task 3 Ask and inspect SQL

<!-- SCREENSHOT REQUIRED
File: images/task-3-ask-and-inspect-sql.png
Capture: The response and generated SQL in the same workspace.
-->

1. Choose **Narrate with SQL** and submit.
2. Review the generated SQL and identify the aggregation and racing data objects.
3. Use the Operations Dashboard telemetry to compare the result.

## Task 4 Compare ways to inspect the response

<!-- SCREENSHOT REQUIRED
File: images/task-4-compare-ways-to-inspect-the-response.png
Capture: Run SQL result rows for the sourcing question.
-->

1. Run **Show SQL** for the supplier deadline and budget question, then try **Run SQL**.
2. Compare the returned supplier with the sourcing scenarios in Operations Dashboard.

## Conclusion and Business Outcome

Racing engineers can use questions as an entry point and inspect the database evidence that supports the response.

