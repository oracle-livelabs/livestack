SELECT design, peak_pct, added_kg, source_id,
       CASE WHEN peak_pct <= 100 THEN 'ELIGIBLE' ELSE 'OVER LIMIT' END AS thermal_status
FROM aiel_sims
ORDER BY CASE WHEN peak_pct <= 100 THEN 0 ELSE 1 END, added_kg, design;
