# Cooling and Readiness Predictions

## Introduction

Choose **Cooling and Readiness Predictions** under **Serve AI**. Each activity uses the Asterion workspace and its connected Oracle services.

Oracle Machine Learning trains on five earlier race and test sessions. Select the default independent hot-track session or the Highland sprint to score a race or test excluded from training. The completed AR-02 race trace remains available for comparison.

Estimated Time: **12 minutes**

### Objectives

- Open the Oracle Machine Learning page
- Review thermal risk predictions
- Review the temperature forecast
- Review capacity alongside risk

## Prerequisites

Train the Asterion Oracle Machine Learning models with `npm run load -- --models` before starting this lab. [Deployment guide](../_deploy/ll-asterion-racing/README.md)

## Task 1 Open the Oracle Machine Learning page

<!-- SCREENSHOT REQUIRED
File: images/task-1-open-the-oracle-machine-learning-page.png
Capture: The Oracle OML model list with model algorithms for the selected forecast horizon.
-->

1. Choose **Cooling and Readiness Predictions** under **Serve AI**.
2. Review the regression and classification model names and algorithms.

## Task 2 Review thermal risk predictions

<!-- SCREENSHOT REQUIRED
File: images/task-2-review-thermal-risk-predictions.png
Capture: The highest five-minute over-limit probabilities and the observed values.
-->

1. Locate the highest five-minute over-limit probabilities.
2. Compare temperatures, observed labels and the actual operating limit.

## Task 3 Review the temperature forecast

<!-- SCREENSHOT REQUIRED
File: images/task-3-review-the-temperature-forecast.png
Capture: The filtered AR-02 forecast and observed series.
-->

1. Compare the predicted and observed temperatures for the selected evaluation session in the forecast chart.
2. Change the race window to minute 40 onward and examine the timing of the peak. Compare one-, five-, and ten-minute horizons and check how the predictions change.

## Task 4 Review capacity alongside risk

<!-- SCREENSHOT REQUIRED
File: images/task-4-review-capacity-alongside-risk.png
Capture: The site capacity table alongside the scored analysis.
-->

1. Compare Design B free and reserved capacity with the Kit Logistics Map.
2. The second-car comparison uses seeded race telemetry.
3. Treat it as workshop model evidence, with physical validation still required.

## Conclusion and Business Outcome

Engineering can use the risk bands and forecast errors to prioritize investigation and separate model evidence from release decisions.

