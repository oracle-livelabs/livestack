CREATE VIEW AIEL_PUMP_LAPS AS SELECT s.*, (s.pump_temp_c - s.limit_c) AS delta_c FROM aiel_pump_source s;
