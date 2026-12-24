# Racing Operations Agents

## Sourcing recommendation · 10 minutes

1. State the design you recommend from the [simulation comparison](../ask-your-data/ask-your-data.md). Cite the simulation IDs, thermal eligibility and difference in added mass. Make your recommendation before opening the agent.
2. Open **Serve AI → Racing Operations Agents**. The page heading is **Engineering Sourcing Assistant**. Under **Sourcing and inspection brief**, choose **Use task** on **Procurement handoff**. Check that its design agrees with your evidence, edit the task if needed, then choose **Send**. The prepared Oracle Select AI Agent looks up the specified part, required inspections and plan for that design.
3. Follow **View recorded agent action** with the action number on the response, when available. In **Recent Agent Actions**, expand **Recorded tool execution**. Check the actual input to `ENGINEERING_REQUIREMENTS_TOOL` and compare its observations with the brief. Record the part, both required checks and the plan they cite. A missing tool record is a gap in your evidence.
4. In **Engineering Evidence Search**, search for the sourcing approval and open the source PDF. Search again for the plan covering physical kit checks. Compare `SPEC-B` (approval `EC-204`) with `TP-B-01`. Explain what sourcing approval permits and what still requires a human engineering release. A required inspection is not evidence that a kit passed it.

**Optional exploration after F1.** Under **Serve Data → Engineering Requirements Network**, select your design and explore the links to its bracket, checks and plan. Follow **Mounting inspection** to **Inspection qualification**. This illustrates the lookup relationships without adding a sixth scene.

## Save view · 5 minutes

1. Open **Catalog → Data Catalog → Open Data Studio**. Confirm the view you created in your assigned schema still exists. For the worksheet, open **Process → Transform Iceberg Data → Open SQL worksheet to inspect AIEL_PUMP_SOURCE**. Sign in as the view owner and run each statement separately:

   ```sql
   SELECT user AS view_owner, view_name FROM user_views
   WHERE view_name = 'AIEL_PUMP_LAPS';

   SELECT case_id, car_id, lap_no, pump_temp_c, limit_c, delta_c
   FROM aiel_pump_laps
   WHERE case_id = 'ASTERION-R1' AND car_id = '01' AND lap_no = 46;
   ```

2. Expect your owner and view name, then one lap row with 138°C, a 125°C limit and a +13°C difference. Open your assigned private learner checkpoint. Save the returned `VIEW_OWNER` as `foundation.schema` and `VIEW_NAME` as `foundation.view`. If the room supplies the kit’s checkpoint writer, run the following from its directory in the assigned learner workspace. Replace the three angle-bracketed values with the checkpoint file path, learner ID and owner for your reservation.

   ```sh
   python3 handoff.py "<checkpoint-file>" "<learner-id>" F1 "schema=<view-owner>" view=AIEL_PUMP_LAPS
   ```

   Reopen the same checkpoint and compare both fields with the worksheet. Keep credentials out of the checkpoint.
3. Keep the same reservation. Give the F2 lead the saved schema and view and confirm the room’s external catalog reference. This completes F1. The published view and its schema reference are the starting point for the separate F2 lab.
