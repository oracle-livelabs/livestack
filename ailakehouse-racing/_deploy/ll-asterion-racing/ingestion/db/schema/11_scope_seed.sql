MERGE INTO workshop_order_access a
USING (
  SELECT p.program_id, persona.name AS persona
  FROM cooling_program p
  CROSS JOIN (
    SELECT 'ASTERION_ENGINEERING' AS name FROM dual UNION ALL
    SELECT 'ASTERION_SOURCING' FROM dual UNION ALL
    SELECT 'ASTERION_LOGISTICS' FROM dual
  ) persona
) source
ON (a.program_id = source.program_id AND a.persona = source.persona)
WHEN NOT MATCHED THEN INSERT (program_id, persona) VALUES (source.program_id, source.persona)
/
