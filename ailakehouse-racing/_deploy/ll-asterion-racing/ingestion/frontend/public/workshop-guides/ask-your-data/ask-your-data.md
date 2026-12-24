# Ask Your Data

## Report and simulations · Compare the designs

Open **Serve AI → Ask Your Data**. Use Oracle Select AI to decide which design meets the fuel-pump operating limit with the least added mass under the same race conditions.

1. Under **Suggested questions**, choose **Simulation evidence**: “How close does each design come to the thermal limit, and which simulation supports each figure?” Edit the question to also ask for each design’s added mass in kilograms.
2. Under **Mode for the next question**, select **Show SQL**, then choose **Send · Show SQL**. Read **Inspect generated SQL**. Does the query read the design, percentage of the operating limit, added mass and source ID from `AIEL_SIMS`? The source columns are `DESIGN`, `PEAK_PCT`, `ADDED_KG` and `SOURCE_ID`. If necessary, choose **Reuse question**, edit it and submit again.
3. When the SQL answers your question, choose **Run this query** on that response to execute the reviewed query. Record all three simulation IDs, peaks and masses. First exclude any design whose peak exceeds 100%. Only then compare the added masses of the eligible designs.
4. State your recommendation and calculate its mass advantage over the other eligible design. Cross-check with the **Design selection** question: “Of the designs that meet the thermal limit, which adds the least weight?” Review and run the SQL as before. If it simply picks the lowest mass across all designs, refine the question.
5. If you need to check the underlying measurements, expand **Inspect simulation measurements**. Reconcile your answer against the three records `SIM-A`, `SIM-B` and `SIM-C`. Carry your recommendation and its supporting figures into the sourcing scene.
