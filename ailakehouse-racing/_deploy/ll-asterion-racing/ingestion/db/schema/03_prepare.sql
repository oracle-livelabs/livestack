MERGE INTO telemetry_sample target
USING (
  SELECT b.event_id, j.*
  FROM bronze_race_event b,
       JSON_TABLE(b.payload, '$' ERROR ON ERROR COLUMNS (
         race_id VARCHAR2(16) PATH '$.raceId',
         car_id VARCHAR2(16) PATH '$.carId',
         elapsed_min NUMBER PATH '$.elapsedMin',
         coolant_c NUMBER PATH '$.coolantC',
         requested_power_pct NUMBER PATH '$.requestedPowerPct',
         delivered_power_pct NUMBER PATH '$.deliveredPowerPct'
       )) j
) source
ON (target.event_id = source.event_id)
WHEN MATCHED THEN UPDATE SET
  target.coolant_c = source.coolant_c,
  target.requested_power_pct = source.requested_power_pct,
  target.delivered_power_pct = source.delivered_power_pct,
  target.is_derated = CASE WHEN source.delivered_power_pct < source.requested_power_pct THEN 1 ELSE 0 END
WHEN NOT MATCHED THEN INSERT (
  event_id, race_id, car_id, elapsed_min, coolant_c, requested_power_pct, delivered_power_pct, is_derated
) VALUES (
  source.event_id, source.race_id, source.car_id, source.elapsed_min, source.coolant_c,
  source.requested_power_pct, source.delivered_power_pct,
  CASE WHEN source.delivered_power_pct < source.requested_power_pct THEN 1 ELSE 0 END
)
/
UPDATE cooling_design
SET semantic_vector = VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING description AS DATA)
/
