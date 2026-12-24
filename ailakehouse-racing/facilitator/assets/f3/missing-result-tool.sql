SELECT k.kit_id, q.check_name, q.plan_id
FROM aiel3_kits k JOIN aiel_requirements q ON q.design=k.design_id
WHERE k.design_id=:design AND NOT EXISTS
 (SELECT 1 FROM aiel3_results r WHERE r.kit_id=k.kit_id AND r.check_name=q.check_name)
ORDER BY k.kit_id, q.check_name
