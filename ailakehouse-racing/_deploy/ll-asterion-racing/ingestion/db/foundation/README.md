# Foundation database interface

## Session 1

The normal Asterion loader installs `AIEL_PUMP_SOURCE`, `AIEL_SIMS`, and `AIEL_REQUIREMENTS` from `../schema/12_foundation.sql` and seeds simulations and requirements from `../schema/13_foundation_seed.sql`. The pump target starts empty. The Iceberg seeder publishes `bronze.fuel_pump_telemetry` and exposes `BRONZE_FUEL_PUMP_ICEBERG` for the prepared Data Transforms flow. The learner creates `AIEL_PUMP_LAPS` using [learner-view.sql](learner-view.sql). Bootstrap does not run this file. [recovery-pump-row.sql](recovery-pump-row.sql) is a scoped recovery of the one assessed source row.

The shared case key is `ASTERION-R1` and the car ID is text `01`. In the wider Asterion story `PREV` and `AR-01` label the corresponding race and car. Elapsed minutes and lap numbers remain distinct. `ENG-RPT-01` is the pump report and `ER-101` is the coolant report. `SPEC-B` and `TP-B-01` are the shared specification and plan. Existing operations use `DS-B` and `TP-204` for their related artifacts and `BRK-B` for the same revised bracket identified as `BRACKET-B` in Foundation. `SIM-A/B/C` refer to prepared pump simulations expressed as percent of the limit. `SIM-*-PREV` refer to the original coolant simulations in °C. `EC-204` has the same sourcing-approval meaning in both.

## Session 2 coordination

- **Session 1 facilitator and learner:** Verify that the assigned Oracle schema owns `AIEL_PUMP_LAPS`, save the actual schema and view in the F1 checkpoint, and give Eli those references with the associated learner and reservation scope.
- **Eli and the Session 2 room lead:** Confirm who administers the AIDP external database catalog and which Oracle principal its connection uses. Obtain the actual catalog reference from that owner, confirm it exposes the assigned learner's schema, and record it as `foundation.external_catalog` in F2 with the editable flow reference and endpoint. The Iceberg REST catalog is a separate service. Keep connection credentials in the reservation credential store.
- **Oracle object owners or authorized DBA:** Grant the confirmed Oracle reader `SELECT` on the learner's `AIEL_PUMP_LAPS` and on the exposed `AIEL_SIMS` and `AIEL_REQUIREMENTS`. Confirm access is restricted to the intended learner scope. If the view references a table in another schema, verify the needed privileges and grantability before exposing the view.
- **Session 2 verification:** Refresh catalog metadata if necessary for the newly created view to appear. Bind [telemetry-tool.sql](telemetry-tool.sql), [simulation-tool.sql](simulation-tool.sql), and [requirements-tool.sql](requirements-tool.sql) using the Workbench parameter syntax. Query through the actual catalog and reader using `ASTERION-R1`, text car ID `01`, and lap `46`. The telemetry tool must return `01, 46, 138, 125, 13`. Confirm the simulation and requirement lookups through that same connection. Record this verification separately from the learner's owner query.

Run the supplied Foundation checkpoint writer in a private working location with the resolved references. The following names are examples. Supply your own persistent checkpoint path and assigned learner ID.

```sh
python3 handoff.py /path/to/private/foundation.json assigned-learner F1 schema=ASTERION view=AIEL_PUMP_LAPS
python3 handoff.py /path/to/private/foundation.json assigned-learner F2 external_catalog=resolved_catalog flow_ref=editable_flow endpoint=https://example.invalid/agent
```

The file uses version `2026-12-09.1` and case `ASTERION-R1`. F2 adds fields without replacing F1 values. The local writer provides atomic sequential writes. The event environment must enforce access to the per-learner directory, validate that the references belong to the learner, and keep the reservation available to F3.

For ontology preparation use [ontology.csv](ontology.csv). The three Foundation engineering PDFs are under `../../demodata/engineering`. Use the PDFs for F2 RAG, and the Markdown copies for Asterion semantic search.

## Session 3 data only

Run [prerelease-seed.sql](prerelease-seed.sql) once in a fresh, authorized learner scope when F3 requires it. It creates and loads `AIEL3_KITS` and `AIEL3_RESULTS`. The F3 scenario is separate from Asterion's operating kit ledger and the keynote’s later four-kit delivery. Make the two F3 objects available to the actual reader only for the intended exercise. Preserve the kit’s expected result pairs:

| Kit | Expected finding |
|---|---|
| KIT-B-01 | Both checks have recorded PASS results. |
| KIT-B-02 | Mounting inspection record is absent. Leak test is recorded as PASS. |
| KIT-B-03 | Leak test record is absent. Mounting inspection is recorded as PASS. |
| KIT-B-04 | Leak test is recorded as FAIL. Mounting inspection is recorded as PASS. |

[missing-result-tool.sql](missing-result-tool.sql) is the shared reference query. It returns only KIT-B-02 and KIT-B-03 for B. A recorded failure needs its own result lookup. The neighboring lead owns the tool and redeployment through the existing F2 endpoint. Engineering must review and approve release.
