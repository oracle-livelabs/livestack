-- Facilitator only, in the assigned learner schema. Preserve existing rows.
INSERT INTO aiel_pump_source
  (case_id, car_id, lap_no, pump_temp_c, limit_c, pressure_bar, flow_lph)
SELECT 'ASTERION-R1', '01', 46, 138, 125, 3.2, 74 FROM dual
WHERE NOT EXISTS (
  SELECT 1 FROM aiel_pump_source
  WHERE case_id = 'ASTERION-R1' AND car_id = '01' AND lap_no = 46
);
COMMIT;
