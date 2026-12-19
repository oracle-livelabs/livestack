INSERT INTO aiel_sims (design, peak_pct, added_kg, source_id)
SELECT 'A',112,0,'SIM-A' FROM dual
WHERE NOT EXISTS (SELECT 1 FROM aiel_sims WHERE design = 'A')
/
INSERT INTO aiel_sims (design, peak_pct, added_kg, source_id)
SELECT 'B',96,0.4,'SIM-B' FROM dual
WHERE NOT EXISTS (SELECT 1 FROM aiel_sims WHERE design = 'B')
/
INSERT INTO aiel_sims (design, peak_pct, added_kg, source_id)
SELECT 'C',94,1.1,'SIM-C' FROM dual
WHERE NOT EXISTS (SELECT 1 FROM aiel_sims WHERE design = 'C')
/
INSERT INTO aiel_requirements (design, part_id, check_name, plan_id)
SELECT 'B','BRACKET-B','Mounting inspection','TP-B-01' FROM dual
WHERE NOT EXISTS (SELECT 1 FROM aiel_requirements WHERE design = 'B' AND check_name = 'Mounting inspection')
/
INSERT INTO aiel_requirements (design, part_id, check_name, plan_id)
SELECT 'B','BRACKET-B','Leak test','TP-B-01' FROM dual
WHERE NOT EXISTS (SELECT 1 FROM aiel_requirements WHERE design = 'B' AND check_name = 'Leak test')
/
