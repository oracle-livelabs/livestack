
# Procurement & Inventory Predictions

## Introduction

**Asterion Racing** needs to anticipate component demand, monitor inventory availability, and identify potential shortages across its engineering and logistics facilities.

Procurement teams need to understand which components may require additional attention, how engineering requests are changing, and where inventory pressure is building.

**Procurement & Inventory Predictions** shows how prepared data in the **AI Lakehouse** can support these planning decisions.

The experience combines **Oracle Machine Learning**, Oracle SQL analytics, and inventory data to present component demand risk, requesting-team patterns, quantity forecasts, component clusters, and inventory exposure.

*Asterion video placeholder: Procurement & Inventory Predictions.*

Estimated Time: **15 minutes**

### Objectives

In this scene, you will:

- Review component demand-risk predictions.
- Explore requesting-team patterns using clustering.
- Review projected component requirements.
- Explore component groups using K-Means clustering.
- Compare inventory availability and potential shortages.
- Understand how prepared lakehouse data supports procurement planning.

## Task 1: Open Procurement & Inventory Predictions

![Asterion screenshot placeholder: Sidebar navigation showing Serve AI and Procurement & Inventory Predictions](images/task-1-open-predictions.png)

Open **Procurement & Inventory Predictions**:

1. In the left sidebar, expand **Serve AI**.
2. Select **Procurement & Inventory Predictions**.
3. Confirm that the page title is **Procurement & Inventory Predictions**.

Review the summary cards at the top of the page:

- **Components classified as surge**
- **Requesting teams**
- **Requested quantity trend R²**
- **Active ML Models**

![Asterion screenshot placeholder: Procurement and inventory prediction summary cards](images/task-1-predictions-summary.png)

This page belongs to Serve AI. It presents analytical results using engineering component, request, demand-signal, and inventory data prepared through the AI Lakehouse.

## Task 2: Review component demand risk

![Asterion screenshot placeholder: Demand Risk tab showing component demand predictions](images/task-2-demand-risk-model-output.png)

Review component demand risk:

1. Select the **Demand Risk** tab.
2. Review the component demand chart and ranked table.
3. Set the demand window to **30 days**.
4. Locate a component such as **Velocityworks BRACKET-B**, if it appears in the results.
5. Review its signal intensity, predicted demand, surge probability, and signal momentum.
6. Change the demand window to **7 days** or **14 days**.
7. Compare the results for the same component, if available.

![Asterion screenshot placeholder: Component demand risk results for the selected reporting window](images/task-2-component-demand-comparison.png)

The Oracle Machine Learning Random Forest model classifies components using demand-related features such as request quantities, signal activity, and engagement.

The surge probability indicates how strongly the component matches the model's surge classification. The displayed demand quantity is calculated separately using request activity, signal data, and the model probability.

**Note:** A high surge probability does not establish that a component will run out of stock. Inventory availability must also be considered.

If the page indicates that a SQL fallback is active, the displayed risk scores are calculated using analytical rules rather than Oracle Machine Learning model scoring.

## Task 3: Explore requesting-team patterns

![Asterion screenshot placeholder: Team Request Patterns tab showing requesting teams and cluster assignments](images/task-3-team-request-patterns.png)

Explore requesting-team patterns:

1. Select **Team Request Patterns**.
2. Review the requesting teams, order counts, days since their last request, and Oracle cluster assignments.
3. Use the **Cluster** selector to filter the results.
4. Compare the request frequency and recency of teams within the selected cluster.
5. Locate a requesting team such as **Powertrain Crew 1**, if available.

Oracle Machine Learning K-Means clustering groups requesting teams according to similarities in their historical request activity.

These groups can help procurement teams understand different patterns of component requirements.

**Note:** Cluster numbers identify groups. A higher cluster number does not indicate greater procurement priority.

If the Oracle cluster column displays **Unavailable**, the results are not Oracle K-Means cluster assignments.

## Task 4: Review the component requirements forecast

![Asterion screenshot placeholder: Forecast tab showing observed and projected component requirements](images/task-4-component-requirements-forecast.png)

Review projected component requirements:

1. Select **Forecast**.
2. Review the **Component Requirements Forecast** chart.
3. Select the **+7 day forecast**.
4. Review the observed daily quantities and projected daily quantities.
5. Review the number of observed days, forecast horizon, and R² value.
6. Change the forecast horizon to **+14 day forecast**.
7. Compare the projected trend with the previous forecast horizon.

![Asterion screenshot placeholder: Fourteen-day component requirements forecast](images/task-4-extended-forecast.png)

The forecast uses Oracle SQL regression functions to calculate a trend from historical daily requested quantities across all components.

The observed quantities represent recorded requests. The projected quantities extend the fitted trend into the selected forecast horizon.

**Note:** R² measures how well the fitted trend explains variation in the observed data. It does not measure future forecast accuracy. A low R² indicates that the linear trend explains little of the observed variation.

Use the forecast as a planning indicator rather than a guaranteed future requirement.

## Task 5: Explore component K-Means clustering

![Asterion screenshot placeholder: Component K-Means tab showing cluster distribution and model information](images/task-5-component-kmeans.png)

Explore component groups:

1. Select **Component K-Means**.
2. Select **K = 3**.
3. Review the number of components grouped, input features, and clustering method.
4. Review the cluster distribution.
5. Expand one of the cluster cards.
6. Review its representative component, categories, members, and membership scores.

![Asterion screenshot placeholder: Expanded component cluster showing representative component and members](images/task-5-component-cluster-details.png)

7. Change the number of clusters to **K = 5**.
8. Compare the resulting component groups.

Oracle Machine Learning K-Means uses features such as component price, weight, request activity, and demand signals to group components with similar characteristics.

The membership score indicates how strongly a component belongs to its assigned cluster. It does not represent the probability of a component failure or inventory shortage.

**Note:** Changing K can rebuild the clustering model. Cluster identifiers, representatives, and membership scores may change.

If the displayed method is **SQL quantiles**, the groups are SQL-derived buckets rather than Oracle K-Means model results.

## Task 6: Review inventory and component availability

![Asterion screenshot placeholder: Inventory tab showing stock status and component availability alerts](images/task-6-inventory-intelligence.png)

Review inventory availability:

1. Select **Inventory**.
2. Review the summary counters for critical or out-of-stock records, at-risk records, surge classifications, and monitored component-location records.
3. Review the stock-status distribution and facility alerts.
4. Locate a component such as **Velocityworks BRACKET-B**, if available.
5. Review its inventory quantity, demand estimate, stock status, and days of supply.
6. Compare the same component across two facilities, if it appears at multiple locations.

![Asterion screenshot placeholder: Component inventory comparison across engineering and logistics facilities](images/task-6-component-inventory-comparison.png)

The inventory view combines recorded stock quantities, stored replenishment planning data, demand estimates, and calculated inventory indicators.

A component can have the same demand-risk score across multiple facilities while having different stock quantities and inventory coverage.

**Note:** The displayed **Available** quantity represents stock on hand. Reserved quantities have not been subtracted from this displayed value.

Inventory counters represent component-location records rather than distinct components or facilities.

The inventory results and Demand Risk results may use different reporting periods. Compare their business implications without assuming that their demand quantities must match.

## Conclusion: Business Outcome

Procurement & Inventory Predictions shows how Asterion Racing can use prepared lakehouse data to support procurement and inventory planning.

Bronze captures source records and demand signals. Silver standardizes and connects the data. Gold provides curated data that can support Oracle Machine Learning models, SQL analytics, and operational planning.

Oracle Machine Learning provides component demand classification and clustering, while Oracle SQL analytics supports quantity forecasting and calculated inventory indicators.

For Asterion, these capabilities help procurement teams identify components requiring attention, understand request patterns, and evaluate potential inventory shortages across engineering and logistics facilities.

## Acknowledgements

- **Author** - Ley Sylvester December 2026
- **Contributor** - Kevin Lazarz
- **Last Updated By/Date** - Ley Sylvester December 2026
