# Build AI Agents with SQL, RAG, and Ontologies in Oracle AI Data Platform

**Foundation Session 2 · 75 minutes**

Build an agent that can answer two engineering questions: Why did Asterion select Design B for sourcing? What does each completed kit require before human engineering release? Give the agent access to your F1 telemetry view, the prepared simulation and requirements records, and the engineering passages that explain them. You will deploy the agent and keep its editable flow for F3.

## 1. Open your F1 handoff through the external catalog

1. Return to the same reservation and open your persistent learner checkpoint. Confirm your learner ID and case `ASTERION-R1`. Read `foundation.schema` and `foundation.view` from your saved [F1 handoff](../racing-operations-agents/racing-operations-agents.md).
2. Open your assigned Oracle AI Data Platform (AIDP) workspace and create an editable agent flow in your learner scope. Select the external catalog assigned to this reservation. Through its Oracle reader, locate `AIEL_PUMP_LAPS` under the exact schema from your checkpoint.
3. Use that catalog and schema for the telemetry tool below. Its first returned row will verify that your new agent can read the view you created in F1. If the reader cannot see your view, check the catalog, schema and learner assignment with the facilitator before proceeding.

## 2. Attach and test the three Oracle SQL tools

Map the named binds to the corresponding tool parameters in your workspace. Test each tool and inspect its returned columns before using it in an agent answer.

| Tool | Oracle source and inputs | Evidence to inspect |
| --- | --- | --- |
| Telemetry | Your learner-owned `AIEL_PUMP_LAPS` through the external catalog. Bind `:case_id` to `ASTERION-R1`, `:car_id` to the text `01`, and `:lap_no` to 46. | Read `CAR_ID`, `LAP_NO`, `PUMP_TEMP_C`, `LIMIT_C` and `DELTA_C`. The F1 row should return `01`, 46, 138°C, 125°C and +13°C. |
| Simulations | `AIEL_SIMS`. Return all designs in design order; this lookup takes no parameters. | Inspect `DESIGN`, `PEAK_PCT`, `ADDED_KG` and `SOURCE_ID`. Keep the source ID with each result so the agent can cite the comparison. |
| Requirements | `AIEL_REQUIREMENTS`. Bind `:design` to `B` and return the matching rows in check-name order. | Inspect `PART_ID`, `CHECK_NAME` and `PLAN_ID`. Both rows should identify `BRACKET-B` and `TP-B-01`. Read the two distinct checks. |

## 3. Attach the RAG tool and trace the requirements

Attach one retrieval-augmented generation (RAG) tool to the prepared index of three engineering PDFs: `ENG-RPT-01`, `SPEC-B` and `TP-B-01`. Use this scoped index throughout F2. The pre-release kit ledger belongs to F3, and the later delivery receipt belongs to the workshop close.

1. Ask the agent for the report passage describing the lap-46 observation. Inspect the retrieved passage and its document ID. The telemetry tool supplies the measured temperature; `ENG-RPT-01` adds that pressure fell to 3.2 bar and flow to 74 L/h. The report leaves the mechanical cause open.
2. Use the prepared ontology to follow Design B to its required part, the revised mounting bracket `BRACKET-B`, and its two required checks, **Mounting inspection** and **Leak test**. Follow the mounting inspection to **Inspection qualification**.
3. Ask what each completed kit requires before release. Compare the requirements tool’s two rows with the retrieved passage from `TP-B-01`. Check that the answer cites the plan. If the scoped retrieval cannot supply it, report the evidence gap. The plan defines required checks; it supplies no inspection outcomes.

## 4. Test the engineering decision and deploy the agent

1. Ask the agent why engineering approved B for sourcing under `EC-204`. Inspect the tool calls, returned SQL rows and cited passages. The answer should use `SPEC-B` and the simulation source IDs to explain the decision.
2. Review the short prepared Deep Insights comparison. Check thermal eligibility first: `SIM-A` peaks at 112% of the pump limit, `SIM-B` at 96%, and `SIM-C` at 94%. Compare added mass among the eligible designs: B adds 0.4 kg and C adds 1.1 kg. Explain why the lighter eligible design was selected. If the facilitator supplies a prepared comparison in place of a live service interaction, identify it as prepared evidence.
3. Deploy your flow to its learner-scoped endpoint. Through that endpoint, ask what B requires before human engineering release. Verify the returned bracket, both required checks and the test-plan citation against the evidence you inspected. Approval for sourcing does not establish that a kit has passed either check.

## 5. Save the persistent F3 handoff

Update the same private checkpoint used in F1. Preserve its version, learner and case identifiers, and all earlier values, including `foundation.schema` and `foundation.view`. Use the reservation’s checkpoint procedure to save these three resolved, nonsecret references together:

| Field | Value to save |
| --- | --- |
| `foundation.external_catalog` | The actual catalog through which the telemetry tool read your F1 view |
| `foundation.flow_ref` | The editable AIDP flow you built and deployed |
| `foundation.endpoint` | The stable deployed endpoint you just tested |

Reopen the checkpoint and confirm that you can locate the editable flow and its tested endpoint from the saved references. Keep credentials in the event credential store.

Before leaving F2, open the facilitator-provided Lab 3 landing page and confirm the meeting location. If OpenAI joins onsite, meet in the combined room for the recap and then join the Foundation section; otherwise remain in your track room. Keep your reservation open. In F3 you will use the event OpenAI tool to extend this same flow and redeploy it behind the same endpoint. Your share-out will identify one kit and an outstanding check and explain how a missing record differs from a recorded failure.

**Pending workshop verification.** Rehearse external-catalog discovery and reader access, SQL parameter binding, indexed-PDF retrieval, ontology and Deep Insights availability in the event region, deployment, and checkpoint recovery in the assigned reservation. Confirm the Lab 3 landing-page location. During rehearsal, capture screenshots of the F1 row through the catalog, the four attached tools, a cited passage and ontology relationship, and the deployed response. Keep credentials and private checkpoint details out of screenshots.
