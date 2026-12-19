CREATE OR REPLACE VIEW silver_stream_telemetry AS
SELECT b.event_id, b.landed_at, p.race_id, p.car_id, p.elapsed_min, p.coolant_c,
       p.requested_power_pct, p.delivered_power_pct, p.replayed_from,
       CASE WHEN p.delivered_power_pct < p.requested_power_pct THEN 1 ELSE 0 END AS is_derated
FROM bronze_telemetry_stream b,
     JSON_TABLE(b.payload, '$' NULL ON ERROR COLUMNS (
       payload_event_id VARCHAR2(64) PATH '$.eventId',
       race_id VARCHAR2(16) PATH '$.raceId',
       car_id VARCHAR2(16) PATH '$.carId',
       elapsed_min NUMBER PATH '$.elapsedMin',
       coolant_c NUMBER PATH '$.coolantC',
       requested_power_pct NUMBER PATH '$.requestedPowerPct',
       delivered_power_pct NUMBER PATH '$.deliveredPowerPct',
       replayed_from VARCHAR2(64) PATH '$.replayedFrom',
       emitted_at VARCHAR2(32) PATH '$.emittedAt'
     )) p
WHERE p.payload_event_id = b.event_id
  AND (p.emitted_at IS NULL OR
    TO_TIMESTAMP(p.emitted_at DEFAULT NULL ON CONVERSION ERROR, 'YYYY-MM-DD"T"HH24:MI:SS.FF3"Z"')
      >= (SELECT SYS_EXTRACT_UTC(changed_at) FROM asterion_dataset_state WHERE state_id = 1))
  AND p.car_id IS NOT NULL AND p.coolant_c IS NOT NULL AND p.elapsed_min >= 0
  AND p.requested_power_pct BETWEEN 0 AND 100 AND p.delivered_power_pct BETWEEN 0 AND 100
/
CREATE OR REPLACE VIEW gold_live_telemetry AS
SELECT t.*, r.temp_limit_c,
       CASE WHEN t.coolant_c > r.temp_limit_c THEN 1 ELSE 0 END AS is_over_limit
FROM silver_stream_telemetry t JOIN race_session r ON r.race_id = t.race_id
/
CREATE OR REPLACE VIEW silver_supplier_updates AS
SELECT update_id, supplier_id, projected_arrival_hour, reason, changed_at
FROM (
  SELECT c.*, ROW_NUMBER() OVER (
    PARTITION BY c.supplier_id ORDER BY c.changed_at DESC, c.update_id DESC
  ) AS newest
  FROM (
    SELECT b.update_id, b.supplier_id, b.projected_arrival_hour, b.reason, b.changed_at
    FROM bronze_supplier_cdc b
    WHERE b.changed_at >= (SELECT SYS_EXTRACT_UTC(changed_at) FROM asterion_dataset_state WHERE state_id = 1)
    UNION ALL
    SELECT h.* FROM supplier_history h
    WHERE NOT EXISTS (SELECT 1 FROM bronze_supplier_cdc b WHERE b.update_id = h.update_id
      AND b.changed_at >= (SELECT SYS_EXTRACT_UTC(changed_at) FROM asterion_dataset_state WHERE state_id = 1))
  ) c
  WHERE c.projected_arrival_hour BETWEEN 0 AND 720
)
WHERE newest = 1
/
CREATE OR REPLACE VIEW gold_supplier_readiness AS
SELECT s.supplier_id, s.supplier_name, s.package_usd,
       COALESCE(c.projected_arrival_hour, s.arrival_hour) AS arrival_hour,
       s.arrival_hour AS baseline_arrival_hour, s.additional_staff,
       c.update_id, c.changed_at, c.reason,
       p.budget_usd - s.package_usd AS remaining_usd,
       p.delivery_due_hour - COALESCE(c.projected_arrival_hour, s.arrival_hour) AS lead_hours,
       CASE WHEN s.qualified = 0 THEN 'Unqualified'
            WHEN COALESCE(c.projected_arrival_hour, s.arrival_hour) > p.delivery_due_hour THEN 'Late'
            WHEN s.package_usd > p.budget_usd THEN 'Over budget'
            ELSE 'Eligible' END AS outcome
FROM supplier_scenario s JOIN cooling_program p ON p.program_id = s.program_id
LEFT JOIN silver_supplier_updates c ON c.supplier_id = s.supplier_id
/
CREATE OR REPLACE VIEW gold_kit_order AS
SELECT o.order_id, o.order_status, p.change_id, p.kits_required, p.budget_usd,
       p.delivery_due_hour, s.supplier_name, s.update_id, s.outcome,
       (SELECT SUM(l.quantity * l.unit_cost_usd) FROM kit_order_line l WHERE l.order_id = o.order_id) AS total_usd,
       (SELECT MAX(r.planned_hour) FROM kit_route_stop r WHERE r.order_id = o.order_id) AS eta_hour,
       s.arrival_hour AS supplier_eta_hour
FROM kit_order o
JOIN cooling_program p ON p.program_id = o.program_id
JOIN gold_supplier_readiness s ON s.supplier_id = o.supplier_id
/
