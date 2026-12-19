# Racing Operations Agents

## Introduction

Choose **Racing Operations Agents** under **Serve AI**. Verify the Asterion cooling team is enabled.. Each activity uses the Asterion workspace and its connected Oracle services.

Select AI Agent registers a thermal evidence tool and a kit-readiness tool. A sequential team uses these tools and exposes the real calls made in its ADB conversation.

Estimated Time: **10 minutes**

### Objectives

- Open the agent workspace
- Review the question and run the team
- Inspect registered tool calls
- Review recent runs

## Prerequisites

The Asterion schema needs the Select AI Agent team and its two registered tools. See the deployment guide for `npm run setup:ai`. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

<!-- VIDEO LOCATION
Capture: A walkthrough of racing operations agents from the opening navigation through the final verification step.
-->

## Task 1 Open the agent workspace

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-agent-workspace.png
Capture: The enabled Asterion cooling team.
-->

1. Choose **Racing Operations Agents** under **Serve AI**.
2. Verify the Asterion cooling team is enabled.

## Task 2 Review the question and run the team

<!-- SCREENSHOT REQUIRED
File: images/task-2-review-the-question-and-run-the-team.png
Capture: The selected overheating and release prompt.
-->

1. Select the suggested overheating and release question and choose **Run operations team**.
2. Wait for Oracle Select AI Agent to complete the two-task sequence.

## Task 3 Inspect registered tool calls

<!-- SCREENSHOT REQUIRED
File: images/task-3-inspect-registered-tool-calls.png
Capture: The native tool history identifying the thermal and kit-readiness evidence calls.
-->

1. Review the thermal evidence and kit readiness calls.
2. Check which source identifiers they return and compare measurements with ER-101 and physical gates with TP-204.

## Task 4 Review recent runs

<!-- SCREENSHOT REQUIRED
File: images/task-4-review-recent-runs.png
Capture: The recent completed run and its response preview.
-->

1. Find the latest run in **Recent completed runs** and compare it with the displayed response.
2. Confirm that physical validation and release remain pending.

## Conclusion and Business Outcome

The engineering team can inspect which tools and records support a readiness recommendation and identify the remaining gates.

