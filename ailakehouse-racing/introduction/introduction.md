# Asterion Racing AI Lakehouse

## Introduction

Asterion Racing faces a critical engineering challenge after overheating affects the performance of both cars during a race. At lap 46, the fuel-pump temperature of Car 01 reaches 138°C, exceeding its operating limit of 125°C. With only one week before the next race, the engineering team must investigate the incident, evaluate alternative cooling designs, and determine which design should advance for sourcing.

In this workshop, you will take on the role of an Asterion Racing team member and explore how Oracle AI Lakehouse brings together operational data, engineering documents, analytics, and AI to support informed decision-making.

You will prepare and explore racing telemetry, retrieve relevant engineering evidence, compare simulation results, and use AI to identify the requirements associated with a proposed design change.

The workshop uses a fictional racing scenario and synthetic datasets to demonstrate real Oracle technologies. Engineering simulation results are provided as prepared evidence.

Estimated Time: **75 minutes**

### Objectives

In this workshop, you will:

- Prepare and transform racing telemetry using Apache Iceberg and Oracle Data Transforms.
- Use Data Studio and AI Assist to explore data and create a reusable SQL view.
- Retrieve relevant engineering evidence using semantic search.
- Use Select AI to explore simulation results and compare cooling designs.
- Use Select AI Agent to identify engineering requirements and physical validation checks.
- Make an evidence-based sourcing recommendation and save a reusable data asset.

## Architecture

Oracle AI Lakehouse brings together data from multiple sources and supports its preparation, transformation, exploration, and consumption through a unified architecture.

The Asterion Racing environment is organized around the following capabilities:

- **Catalog:** Discover and explore available data assets.
- **Ingest:** Collect operational data through batch loading, real-time streaming, and change data capture.
- **Process:** Prepare, standardize, and transform data through Bronze, Silver, and Gold layers.
- **Serve Data:** Explore prepared data through dashboards, analytics, and connected business information.
- **Serve AI:** Use AI-powered search, natural language queries, and AI agents to uncover insights and support decisions.

<!-- SCREENSHOT REQUIRED
File: images/architecture-overview.png
Capture: The Asterion Racing welcome page and AI Lakehouse navigation.
-->

## Workshop Journey

The 75-minute Foundation Session guides you through the engineering investigation, from preparing racing telemetry to recommending a cooling design based on available evidence.

| Activity | Estimated Time |
| --- | --- |
| Introduce the engineering challenge | 10 minutes |
| Transform telemetry and create a reusable view | 30 minutes |
| Retrieve engineering evidence and compare designs | 20 minutes |
| Recommend a design and verify engineering requirements | 10 minutes |
| Save and verify the Lakehouse view | 5 minutes |
| **Total** | **75 minutes** |

Additional independent labs are available through the workshop navigation for participants who wish to explore other Oracle AI Lakehouse capabilities.

## Conclusion

Through this workshop, you will experience how Oracle AI Lakehouse connects data preparation, analytics, and AI to help organizations turn diverse data into actionable insights and support evidence-based business decisions.