CREATE TABLE bronze_telemetry_stream (
  event_id VARCHAR2(64) PRIMARY KEY,
  payload VARCHAR2(4000) NOT NULL CHECK (payload IS JSON),
  landed_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL
)
/
CREATE TABLE bronze_supplier_cdc (
  update_id VARCHAR2(64) PRIMARY KEY,
  supplier_id VARCHAR2(16) NOT NULL,
  projected_arrival_hour NUMBER NOT NULL,
  reason VARCHAR2(500) NOT NULL,
  changed_at TIMESTAMP NOT NULL
)
/
COMMENT ON TABLE bronze_telemetry_stream IS 'GoldenGate Stream Analytics Kafka landing. Payload contains replay metadata and raw temperature and power measurements.'
/
COMMENT ON TABLE bronze_supplier_cdc IS 'GoldenGate CDC mirror for supplier shipment updates authored in the operational source.'
/
CREATE OR REPLACE VIEW bronze_telemetry_recipe AS
SELECT event_id, landed_at,
       JSON_VALUE(payload, '$.carId') AS car_id,
       JSON_VALUE(payload, '$.coolantC' RETURNING NUMBER) AS coolant_c,
       JSON_VALUE(payload, '$.requestedPowerPct' RETURNING NUMBER) AS requested_power_pct,
       JSON_VALUE(payload, '$.deliveredPowerPct' RETURNING NUMBER) AS delivered_power_pct
FROM bronze_telemetry_stream
/
CREATE TABLE silver_cooling_design_lab (
  design_id VARCHAR2(16) PRIMARY KEY,
  design_name VARCHAR2(100) NOT NULL,
  family VARCHAR2(50) NOT NULL,
  added_kg NUMBER NOT NULL CHECK (added_kg >= 0),
  description VARCHAR2(500) NOT NULL,
  document_id VARCHAR2(32) NOT NULL
)
/
COMMENT ON TABLE silver_cooling_design_lab IS 'Workshop Data Transforms target for standardized cooling design records sourced from Bronze Iceberg.'
/
CREATE OR REPLACE VIEW cooling_design_ready AS
SELECT design_id, design_name, family, added_kg, description, document_id
FROM silver_cooling_design_lab
/

COMMENT ON TABLE engineering_document_chunk IS 'Embedded engineering passages with stable document and section citations.'
/
COMMENT ON TABLE test_session IS 'Race or test traces joined by session ID to PostgreSQL, and by design ID to the wider engineering corpus.'
/
