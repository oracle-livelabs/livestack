# Need Help

## Recover your place in the workshop

Return to the same [LiveLabs reservation](?lab=getstarted) and check its expiration, launch details and assigned learner identity. Use your private checkpoint to find the last saved object. Preserve the learner’s work while the facilitator checks the failing step.

| Symptom | What to check |
| --- | --- |
| F1 telemetry is missing or the view returns no row | Check the Data Transforms job and target schema. Look for `ASTERION-R1`, car `01` as text, lap `46` in `AIEL_PUMP_SOURCE`, then query the learner-owned `AIEL_PUMP_LAPS`. The expected temperature difference is +13°C. Tell the facilitator which query first lost the row. |
| An F1 evidence lookup is empty | Identify the lookup and expected source. Check the scoped document index for the report or plan, the SQL source for simulations, or the design parameter for requirements. If a service is unavailable, report the error separately from a successful lookup with no matches. |
| The handoff owner or view name is unclear | Follow **Publish and verify your lap view** in the [Foundation Event Path](?lab=foundation-path). Compare the returned values with the reopened private checkpoint. Confirm the external catalog reference with the room lead. |

## Contact support

Give the facilitator the session, lab, task, affected service, exact error and last successful check. Include a nonsecret job, run or event identifier where available. For reservation or service issues, use the [LiveLabs help guide](https://livelabs.oracle.com/cdn/common/labs/need-help/need-help-livelabs.md). Keep passwords, wallets, private checkpoints and signed URLs out of support reports.

**Pending workshop validation.** Confirm reservation-specific service entry points, diagnostic controls and facilitator recovery locations during rehearsal.
