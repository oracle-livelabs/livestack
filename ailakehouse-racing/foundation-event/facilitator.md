# Foundation Session 1 facilitator guide

Use the [75-minute attendee path](foundation-event.md). The class result is a learner-owned `AIEL_PUMP_LAPS` over transformed pump telemetry. Preserve learner work if recovery is needed.

## Before class

- Confirm each reservation has a distinct assigned schema or database. The Asterion app and existing Data Transforms provisioning default to `ASTERION`; record the actual schema. For multiple learners sharing a database, coordinate separate learner schemas, Data Studio profiles, and correctly bound Data Transforms targets before using this route. Do not share a mutable target.
- Confirm that the Iceberg snapshot `bronze.fuel_pump_telemetry` is registered as `BRONZE_FUEL_PUMP_ICEBERG`; reverse-engineer it and `AIEL_PUMP_SOURCE` into the existing Oracle Data Transforms model. Confirm **standardize_fuel_pump_laps** points to that learner’s target. Leave the assessed view absent.
- Check that Data Studio AI Assist, the existing Select AI profile, semantic search, and `AIEL_FOUNDATION_TEAM` are available. Use the Asterion baseline dataset. Prepare a facilitator recovery copy, plus the checkpoint writer location, private checkpoint path, and assigned learner ID.
- Agree with Eli on the Oracle reader, catalog name, discovery procedure and schema isolation before the handoff rehearsal. The local configuration does not establish those values or prove access.

## Answer key and recovery

| Time | Evidence to inspect | Recovery |
|---:|---|---|
| 10 | Participant identifies the pump incident and keeps the 108°C coolant readings distinct. | If an attendee opens the standard design path, return to the Foundation guide and verify the correct reservation and schema. |
| 30 | Source `ASTERION-R1/01/46` is `KIT_SUPPLIED`. Curated result is 138°C, 125°C, 3.2 bar, 74 L/h. A fresh flow yields nine unique case/car/lap pairs. The view returns a +13°C delta on lap 46. | Check Iceberg reads before retrying any failed mapping. Correct wrong source/target or key settings, then retry. If the service is unavailable, use [recovery-pump-row.sql](../_deploy/ll-asterion-racing/ingestion/db/foundation/recovery-pump-row.sql) in the correct learner scope. It inserts the supplied row only when missing. If a conflicting row already exists, investigate the mapping or move to a scoped recovery copy. Label the recovered exercise as such. |
| 20 | `ENG-RPT-01` supports the observation without proving root cause. Select AI uses `AIEL_SIMS`, returns `SIM-A/B/C`, and qualifies B and C at or below 100%. | Check the Foundation search option and baseline document index. If vector search is unavailable, open the [prepared report](../_deploy/ll-asterion-racing/ingestion/demodata/engineering/ENG-RPT-01.md). If Select AI fails, use the [comparison SQL](../_deploy/ll-asterion-racing/ingestion/db/foundation/simulation-comparison.sql) in SQL Worksheet. Identify prepared results or supplied SQL during the debrief. |
| 10 | B is the lightest eligible design at 0.4 kg. `EC-204` is sourcing approval. The agent tool returns `BRACKET-B`, two required checks, and `TP-B-01`. | Verify the Foundation team and registered tool are enabled. If the team cannot run, show the [requirements SQL](../_deploy/ll-asterion-racing/ingestion/db/foundation/requirements-tool.sql) with `:design` bound to `B`. Ask the learner to explain the records and distinguish the fallback from a live tool trace. |
| 5 | The learner’s schema owns the view and the query returns the exact row. The writer reports **Saved F1**, and the reopened checkpoint matches the assigned learner ID, case, verified schema, and view. | If AI Assist cannot draft the definition, use [learner-view.sql](../_deploy/ll-asterion-racing/ingestion/db/foundation/learner-view.sql) as the recovery starter. Inspect any existing view before changing it. Keep an existing learner view intact and validate its SQL. Save a recovered view under the same contract in a facilitator-assigned isolated recovery schema when necessary. Record the schema that F2 must actually query. |

## Cross-session handoff with Eli

The [Foundation interface README](../_deploy/ll-asterion-racing/ingestion/db/foundation/README.md) records the objects, fixture mappings, access checks, checkpoint format, and F3 expected results. F1 records `schema` and `view`. F2 owns the resolved `external_catalog`, editable `flow_ref`, and deployed `endpoint` fields. Keep the checkpoint in persistent learner-scoped storage and keep credentials in the reservation credential store. Replace example values before class. A successful owner query and a separate successful query through the actual AIDP external catalog and reader are required for end-to-end sign-off.

For F2, provide only the Foundation engineering PDFs `ENG-RPT-01`, `SPEC-B`, and `TP-B-01` for RAG. Keep the full keynote, F3 inspection ledger and final delivery receipt outside early retrieval. Give F3 a scoped recovery flow only after the F2 team confirms the interface. Show learners what to reopen, where they will meet, and which kit ID and missing check they will share.

<!-- SCREENSHOTS REQUIRED: Real catalog verification through the intended reader and an example nonsecret checkpoint. -->

## Final Foundation share-out — Session 3 close

After learners share a missing kit/check pair and explain how it differs from a recorded failure, ask what evidence engineering still needs before release and how the gap could affect installation or scheduling. Then reveal the **later keynote outcome** from Scene 4. Both checks were accepted on all four kits, engineering authorized release, and the four kits arrived **six hours early** for **$26,000 against a $30,000 budget**. Installation and final track checks remained pending.

Present Scene 4 or the final receipt as facilitator material at this point. Keep it out of the early engineering search and Session 2 RAG corpus. Keep the Session 3 pre-release ledger separate so the later outcome cannot answer the missing-result exercise.
