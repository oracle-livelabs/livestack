CREATE TABLE bronze_race_event (
  event_id VARCHAR2(64) PRIMARY KEY,
  payload JSON NOT NULL
)
/
CREATE TABLE race_session (
  race_id VARCHAR2(16) PRIMARY KEY,
  race_name VARCHAR2(120) NOT NULL,
  phase VARCHAR2(16) NOT NULL,
  race_offset_hours NUMBER NOT NULL,
  ambient_c NUMBER NOT NULL,
  temp_limit_c NUMBER NOT NULL
)
/
CREATE TABLE telemetry_sample (
  event_id VARCHAR2(64) PRIMARY KEY REFERENCES bronze_race_event,
  race_id VARCHAR2(16) NOT NULL REFERENCES race_session,
  car_id VARCHAR2(16) NOT NULL,
  elapsed_min NUMBER NOT NULL CHECK (elapsed_min >= 0),
  coolant_c NUMBER NOT NULL,
  requested_power_pct NUMBER NOT NULL CHECK (requested_power_pct BETWEEN 0 AND 100),
  delivered_power_pct NUMBER NOT NULL CHECK (delivered_power_pct BETWEEN 0 AND 100),
  is_derated NUMBER(1) NOT NULL CHECK (is_derated IN (0, 1))
)
/
CREATE TABLE engineering_document (
  document_id VARCHAR2(32) PRIMARY KEY,
  title VARCHAR2(160) NOT NULL,
  body VARCHAR2(4000) NOT NULL
)
/
CREATE TABLE cooling_design (
  design_id VARCHAR2(16) PRIMARY KEY,
  design_name VARCHAR2(100) NOT NULL,
  family VARCHAR2(50) NOT NULL,
  added_kg NUMBER NOT NULL,
  description VARCHAR2(500) NOT NULL,
  drawing_path VARCHAR2(120) NOT NULL,
  document_id VARCHAR2(32) NOT NULL REFERENCES engineering_document,
  semantic_vector VECTOR(384, FLOAT32),
  image_vector VECTOR
)
/
CREATE TABLE simulation_run (
  run_id VARCHAR2(24) PRIMARY KEY,
  design_id VARCHAR2(16) NOT NULL REFERENCES cooling_design,
  race_id VARCHAR2(16) NOT NULL REFERENCES race_session,
  peak_c NUMBER NOT NULL,
  run_status VARCHAR2(32) NOT NULL,
  evidence_label VARCHAR2(80) NOT NULL,
  UNIQUE (design_id, race_id)
)
/
CREATE TABLE readiness_site (
  site_id VARCHAR2(16) PRIMARY KEY,
  site_name VARCHAR2(100) NOT NULL,
  latitude NUMBER NOT NULL,
  longitude NUMBER NOT NULL,
  location SDO_GEOMETRY NOT NULL
)
/
CREATE TABLE design_site_capacity (
  capacity_id VARCHAR2(32) PRIMARY KEY,
  design_id VARCHAR2(16) NOT NULL REFERENCES cooling_design,
  site_id VARCHAR2(16) NOT NULL REFERENCES readiness_site,
  available NUMBER NOT NULL CHECK (available >= 0),
  reserved NUMBER NOT NULL CHECK (reserved BETWEEN 0 AND available),
  UNIQUE (design_id, site_id)
)
/
CREATE TABLE design_requirement (
  requirement_id VARCHAR2(32) PRIMARY KEY,
  requirement_type VARCHAR2(24) NOT NULL,
  requirement_name VARCHAR2(120) NOT NULL,
  document_id VARCHAR2(32) NOT NULL REFERENCES engineering_document
)
/
CREATE TABLE design_requires (
  design_id VARCHAR2(16) REFERENCES cooling_design,
  requirement_id VARCHAR2(32) REFERENCES design_requirement,
  PRIMARY KEY (design_id, requirement_id)
)
/
CREATE TABLE cooling_program (
  program_id VARCHAR2(16) PRIMARY KEY,
  design_id VARCHAR2(16) NOT NULL REFERENCES cooling_design,
  change_id VARCHAR2(16) NOT NULL,
  sourcing_status VARCHAR2(48) NOT NULL,
  kits_required NUMBER NOT NULL,
  delivery_due_hour NUMBER NOT NULL,
  budget_usd NUMBER NOT NULL
)
/
CREATE TABLE supplier_scenario (
  supplier_id VARCHAR2(16) PRIMARY KEY,
  program_id VARCHAR2(16) NOT NULL REFERENCES cooling_program,
  supplier_name VARCHAR2(80) NOT NULL,
  package_usd NUMBER NOT NULL,
  arrival_hour NUMBER NOT NULL,
  qualified NUMBER(1) NOT NULL CHECK (qualified IN (0, 1)),
  additional_staff NUMBER NOT NULL
)
/
CREATE TABLE cooling_kit (
  kit_id VARCHAR2(16) PRIMARY KEY,
  program_id VARCHAR2(16) NOT NULL REFERENCES cooling_program,
  mounting_status VARCHAR2(20) NOT NULL,
  leak_status VARCHAR2(20) NOT NULL,
  release_status VARCHAR2(20) NOT NULL,
  delivery_status VARCHAR2(20) NOT NULL,
  installation_status VARCHAR2(20) NOT NULL,
  track_check_status VARCHAR2(20) NOT NULL
)
/
CREATE PROPERTY GRAPH cooling_requirements_graph
  VERTEX TABLES (
    cooling_design KEY (design_id) LABEL cooling_design PROPERTIES (design_id, design_name, family),
    design_requirement KEY (requirement_id) LABEL design_requirement
      PROPERTIES (requirement_id, requirement_name, requirement_type, document_id)
  )
  EDGE TABLES (
    design_requires
      KEY (design_id, requirement_id)
      SOURCE KEY (design_id) REFERENCES cooling_design (design_id)
      DESTINATION KEY (requirement_id) REFERENCES design_requirement (requirement_id)
      LABEL design_requires NO PROPERTIES
  )
/
CREATE OR REPLACE JSON RELATIONAL DUALITY VIEW cooling_design_dv AS
SELECT JSON {
  '_id': d.design_id,
  'name': d.design_name,
  'family': d.family,
  'addedKg': d.added_kg,
  'siteCapacity': [
    SELECT JSON {
      '_id': c.capacity_id,
      'siteId': c.site_id,
      'available': c.available,
      'reserved': c.reserved
    }
    FROM design_site_capacity c WHERE c.design_id = d.design_id
  ],
  'simulations': [
    SELECT JSON {
      '_id': s.run_id,
      'raceId': s.race_id,
      'peakC': s.peak_c,
      'status': s.run_status,
      'evidence': s.evidence_label
    }
    FROM simulation_run s WHERE s.design_id = d.design_id
  ]
}
FROM cooling_design d
/
CREATE OR REPLACE VIEW gold_telemetry AS
SELECT t.*, r.temp_limit_c,
       CASE WHEN t.coolant_c > r.temp_limit_c THEN 1 ELSE 0 END AS is_over_limit
FROM telemetry_sample t JOIN race_session r ON r.race_id = t.race_id
/
CREATE OR REPLACE VIEW gold_cooling_watch AS
WITH requirement_counts AS (
  SELECT design_id, COUNT(*) AS requirement_count
  FROM GRAPH_TABLE(cooling_requirements_graph
    MATCH (d IS cooling_design)-[e IS design_requires]->(r IS design_requirement)
    COLUMNS (d.design_id AS design_id))
  GROUP BY design_id
), capacity AS (
  SELECT c.design_id, SUM(c.available - c.reserved) AS free_kits, SUM(c.reserved) AS reserved_kits,
         MIN(CASE WHEN c.available > c.reserved THEN
           SDO_GEOM.SDO_DISTANCE(s.location, target.location, 0.05, 'unit=KM')
         END) AS nearest_free_km
  FROM design_site_capacity c JOIN readiness_site s ON s.site_id = c.site_id
  CROSS JOIN (SELECT location FROM readiness_site WHERE site_id = 'TRACK') target
  GROUP BY c.design_id
)
SELECT d.design_id, d.design_name, d.family, d.added_kg, d.description, d.drawing_path,
       s.run_id, s.peak_c, s.evidence_label, r.temp_limit_c - s.peak_c AS thermal_margin_c,
       NVL(g.requirement_count, 0) AS requirement_count,
       NVL(c.free_kits, 0) AS free_kits, NVL(c.reserved_kits, 0) AS reserved_kits,
       ROUND(c.nearest_free_km, 1) AS nearest_free_km
FROM cooling_design d
JOIN simulation_run s ON s.design_id = d.design_id
JOIN race_session r ON r.race_id = s.race_id AND r.race_id = 'PREV'
LEFT JOIN requirement_counts g ON g.design_id = d.design_id
LEFT JOIN capacity c ON c.design_id = d.design_id
/
CREATE OR REPLACE VIEW gold_supplier_readiness AS
SELECT s.supplier_id, s.supplier_name, s.package_usd, s.arrival_hour, s.additional_staff,
       p.budget_usd - s.package_usd AS remaining_usd,
       p.delivery_due_hour - s.arrival_hour AS lead_hours,
       CASE WHEN s.qualified = 1 AND s.package_usd <= p.budget_usd
                  AND s.arrival_hour <= p.delivery_due_hour THEN 'Eligible'
            WHEN s.qualified = 0 THEN 'Unqualified'
            WHEN s.arrival_hour > p.delivery_due_hour THEN 'Late'
            ELSE 'Over budget' END AS outcome
FROM supplier_scenario s JOIN cooling_program p ON p.program_id = s.program_id
/
