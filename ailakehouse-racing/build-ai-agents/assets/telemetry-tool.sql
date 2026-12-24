SELECT car_id, lap_no, pump_temp_c, limit_c, delta_c FROM AIEL_PUMP_LAPS WHERE case_id = :case_id AND car_id = :car_id AND lap_no = :lap_no
