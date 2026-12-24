# Asterion Racing AI Lakehouse LiveStack · F1 facilitator guide

**Instructor copy · 75 minutes**

Lead **Prepare and Explore Data with SQL and AI in Oracle AI Lakehouse** using the [Foundation Event Path (75 Minutes)](../foundation-path/foundation-path.md). Finish with the learner’s published Oracle view and reopened checkpoint. Keep this guide, answer keys and recovery material outside learner navigation, search indexes and projected screens.

## Before class

- Provide each learner with the assigned reservation, schema sign-in, private checkpoint location and the room’s external catalog reference. Confirm these are accessible before the timed path.
- Rehearse Data Studio AI Assist, engineering report retrieval, the Select AI simulation comparison and the prepared requirements lookup as the learner. Capture learner-safe screenshots during the rehearsal.
- Use the three engineering PDFs for the early document index. Reserve the prerelease ledger and final delivery receipt for the separate F3 lab.
- Prepare learner-scoped recovery copies. Preserve existing views and checkpoints and identify any recovery output used during the exercise.

### Reservation preparation

1. Confirm automatic provisioning registered `PG.AIEL_TELEMETRY_ICEBERG`. Read its `ASTERION-R1 / 01 / 46` row. Confirm that a fresh reservation’s `PG.AIEL_PUMP_SOURCE` starts empty. If the source is unavailable, record the reservation and provisioning error for the deployment operator.
2. In a rehearsal reservation, run `wf_f1_pump_telemetry` in project `peakgear_medallion` twice. Both runs should leave one target row for the key and a +13°C difference. Leave the live learner to run the workflow and create the view.

   ```sql
   SELECT case_id, car_id, lap_no, COUNT(*) AS observations,
          MIN(pump_temp_c-limit_c) AS delta_c
   FROM pg.aiel_pump_source
   WHERE case_id='ASTERION-R1' AND car_id='01' AND lap_no=46
   GROUP BY case_id,car_id,lap_no;
   ```

3. In Serve Data → Engineering Evidence Search, search for the pressure and flow at lap 46, open the returned report and compare it with the original PDF. Confirm all three documents have embeddings with `SELECT doc_name FROM pg.aiel_engineering_docs WHERE embedding IS NOT NULL`. If the model was unavailable at load time, reapply `ingestion/db/data/load_engineering_evidence.sql` as PG once the existing model is ready. In Ask Your Data inspect the generated SQL and simulation rows. Run the prepared sourcing lookup in Racing Operations Agents and inspect the tool history.

## F1 · Prepare and Explore Data with SQL and AI in Oracle AI Lakehouse

| Instructor pacing | Assessment | Recovery |
| --- | --- | --- |
| 10 min · opening | The learner identifies the fuel-pump observation by case `ASTERION-R1`, car `01`, lap 46. Open the [Operations Dashboard exercise](../operations-dashboard/operations-dashboard.md). | Use the supplied telemetry row to re-establish the case and units. |
| 30 min · transform and view | Observe the learner run the [Iceberg transform](../process-bronze-to-silver/process-bronze-to-silver.md) and use [Data Studio Catalog](../data-catalog/data-catalog.md) to create and inspect the view. The source and target agree on 138°C, a 125°C limit, 3.2 bar and 74 L/h. The view retains the source columns and adds numeric `DELTA_C`. | Check the source read and target binding first. If necessary, use a scoped recovery dataset. Use the kit’s `learner-view.sql` as a recovery starter after the learner attempts the task. Preserve an existing view and check its definition before choosing a recovery schema. |
| 20 min · report and simulations | The learner cites [the engineering report](../thermal-event-monitoring/thermal-event-monitoring.md) without asserting a mechanical cause, then inspects [Select AI’s SQL](../ask-your-data/ask-your-data.md). A peaks at 112% and adds 0 kg; B at 96% and 0.4 kg; C at 94% and 1.1 kg. Check the citations `SIM-A/B/C` and that eligibility precedes the mass comparison. | If retrieval fails, use the supplied report passage. If Select AI fails, review the rows with the kit’s `simulation-tool.sql`. Identify which evidence came from a recovery source. |
| 10 min · sourcing recommendation | The learner recommends B, cites `SPEC-B` and `EC-204` for sourcing approval, and inspects the [prepared agent lookup](../racing-operations-agents/racing-operations-agents.md). Expect `BRACKET-B`, Mounting inspection and Leak test under `TP-B-01`. Human release requires physical evidence for each kit. | Check the tool binding. If unavailable, use `requirements-tool.sql` with design B and ask the learner to explain the two rows. |
| 5 min · save view | The learner owns and queries `AIEL_PUMP_LAPS`. The lap-46 row retains car ID `01` and returns `DELTA_C = 13`. Reopen the checkpoint and verify the saved schema and view. | Resolve owner or checkpoint mismatches in the same learner scope. Give F2 the schema that actually owns the verified view. |

## Close F1

Have each learner reopen their private checkpoint and read back the published view owner and name. Confirm the F2 lead has those references and the room’s external catalog reference. End the learner workshop here.

## Live reservation checkpoint

| Check | Evidence to record |
| --- | --- |
| F1 telemetry and learner handoff | Confirm the published Iceberg source, initially empty target, repeatable transformation, measured temperature difference and learner-created view under the intended account. |
| Evidence, graph and simulations | Retrieve passages from each original PDF, open the source links, traverse the engineering dependencies and check thermal eligibility before comparing added mass. |
| Select AI and sourcing agent | Exercise all four modes, edit and reuse a question, inspect and execute validated SQL. Time a slow request through the public reservation URL. Run each suggested task and a custom question. Check the active profile, response-to-action link, tool inputs and observations, follow-up, design switch and cleared conversation. |
| Component search and logistics | Check illustrated-first browsing, the full catalog, exact-image and different-image searches, and text ranking. Compare BRACKET-B signal counts in search and details. Keep its inventory discrepancy open: 657 reported units versus 646 across eight displayed locations and nine stocked locations in Select AI. Compare site, row grain, stock definition, account visibility and refresh time. |
| Orders, logistics and supply dashboard | Locate KIT-PO-204, inspect the duality document, compare estimated delivery with actual milestones and check route endpoints, spatial distance and facility utilization. Reconcile capacity alerts and dashboard counts against the same account and time window. |
| Predictions | Compare daily quantities, count, fit and projections with the visible order lines. Confirm the legacy value response and check K = 3, 5 and 10, representative members and the displayed scoring method. Verify demand probabilities, team patterns, monitored site-component rows and days of coverage against the supporting data. |

## Instructor reference for separate Foundation labs

The following material supports the F2 and F3 leads. Each lab has its own 75-minute slot and its own completion criteria. During downstream rehearsal, verify catalog access, all three SQL tools and document retrieval, then reopen the saved flow and confirm the missing-result extension behind the original endpoint.

1. For F2 use only the three PDFs and `ontology.csv` in `ingestion/demodata/engineering/` for the respective RAG and ontology imports. The three parameterized SQL definitions and original checkpoint writer are in `build-ai-agents/assets/`. Bind the external catalog’s reader to the actual saved owner and view. Confirm one retrieval per PDF and test each SQL tool. Save the editable flow reference and endpoint in the same learner-private checkpoint after deployment.
2. At F3 only, inspect the learner schema for `AIEL3_KITS` and `AIEL3_RESULTS`. In a fresh F3 scope execute `facilitator/assets/f3/prerelease-seed.sql` and commit. If either table already exists, reconcile its contents before retrying. Keep `missing-result-tool.sql` as the instructor recovery answer while learners develop their query with OpenAI. Reopen the F2 flow and verify both tools behind the same saved endpoint after redeployment.

### F2 · Build AI Agents with SQL, RAG, and Ontologies in Oracle AI Data Platform

Use the [F2 learner lab](../build-ai-agents/build-ai-agents.md). Within the 75-minute session, observe catalog access first, then tool results and citations, then deployment and handoff.

1. **Prove the F1 handoff.** Have the learner bind the telemetry tool through the external catalog to the saved schema and view. Ask for `ASTERION-R1 / 01 / 46` and inspect the returned 138°C. If the owner query works but the tool fails, check the catalog, reader access, schema and parameter types, including the text car ID.
2. **Inspect the four tools.** Check one RAG tool and three Oracle SQL tools for telemetry, simulations and requirements. Ask the learner to trace B through the ontology to its bracket, both checks and the mounting-inspection qualification. Inspect the rows and cited plan, then review the short Deep Insights comparison. If regional availability limits the demonstration, label the prepared comparison. If plan retrieval fails, have the learner report the evidence gap.
3. **Verify the deployed response.** Ask the requirements question through the learner’s endpoint. Check the test-plan citation, confirm the flow reopens for editing, and verify the saved references. For a failed deployment, preserve the editable flow, confirm its learner scope and retry the endpoint check. Coordinate any recovery flow with the F2 lead before handing it to F3.

### Persistent handoff and room transition

Use the kit’s versioned checkpoint in private, persistent learner storage. Preserve earlier fields on each update, use atomic replacement, and keep credentials in the reservation credential store.

| Producer | Record | Consumer verification |
| --- | --- | --- |
| F1 | `foundation.schema`, `foundation.view` | F2 reads the learner’s actual view through its assigned external catalog. |
| F2 | `foundation.external_catalog`, `foundation.flow_ref`, `foundation.endpoint` | F3 checks learner and case, reopens the editable flow, and calls the saved endpoint before extending it. |

At the end of F2, open the Lab 3 landing page. Identify the saved flow, endpoint, meeting location and share-out question. Ask learners to bring back one kit ID and an outstanding check; reserve the answer for their investigation. If OpenAI is onsite, regroup for the shared recap and split by track. Otherwise remain in the track rooms. Both formats use the event OpenAI tool.

### F3 · Extend Your AI Solution with Enterprise Data and OpenAI

Use the [F3 learner lab](../extend-ai-agent/extend-ai-agent.md). Within the 75-minute session, allow time for the original endpoint check, one tool extension, redeployment, share-out and closing debrief.

1. Start with the live F2 flow and its original requirements response. If a reference fails, reconcile the checkpoint with the F2 lead before using a learner-scoped recovery copy.
2. Observe the learner use OpenAI to draft a tool with the `:design` bind. For B, four kits × two required checks gives eight expected pairs; six results are recorded. The tool returns `KIT_ID`, `CHECK_NAME`, `PLAN_ID` for absent pairs. If a failure appears as missing, inspect whether the query matched both kit and check and counted every recorded status. The kit’s `missing-result-tool.sql` is an instructor recovery reference.
3. Test the extension and redeploy the same agent behind the saved endpoint. Repeat the original F2 question and the new missing-result question through that endpoint. Check the following against the pre-release ledger.

| Kit | Expected finding |
| --- | --- |
| KIT-B-01 | Both checks passed. No missing pair. |
| KIT-B-02 | Mounting inspection is missing under TP-B-01. |
| KIT-B-03 | Leak test is missing under TP-B-01. |
| KIT-B-04 | Mounting inspection passed. Leak test has a recorded failure, LEAK-04. No missing pair. |

**Share-out.** Each learner gives one kit ID and its absent check, cites the plan, and explains how a recorded failure differs from missing evidence. Ask what a human engineer still needs before release and how the gap could affect installation or scheduling. Complete this discussion before showing the later outcome.

### Facilitator only · F3 close

Reveal Keynote Scene 4 or the final receipt now. Both physical checks were accepted on all four kits, engineering authorized release, and the four kits arrived **six hours early** for **$26,000 against a $30,000 budget**. Installation and final track checks remained pending. Explain that the learner’s query answered an earlier, pre-release question; the later receipt reflects evidence acquired afterward.
