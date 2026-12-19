CREATE TABLE thermal_notice (
  notice_id VARCHAR2(20) PRIMARY KEY,
  race_id VARCHAR2(16) NOT NULL REFERENCES race_session,
  event_id VARCHAR2(64) REFERENCES telemetry_sample,
  document_id VARCHAR2(32) NOT NULL REFERENCES engineering_document,
  severity VARCHAR2(20) NOT NULL,
  notice_type VARCHAR2(48) NOT NULL,
  title VARCHAR2(200) NOT NULL,
  detail VARCHAR2(1200) NOT NULL,
  embedding VECTOR(384, FLOAT32)
)
/
CREATE TABLE kit_order (
  order_id VARCHAR2(20) PRIMARY KEY,
  program_id VARCHAR2(16) NOT NULL REFERENCES cooling_program,
  supplier_id VARCHAR2(16) NOT NULL REFERENCES supplier_scenario,
  order_status VARCHAR2(32) NOT NULL
)
/
CREATE TABLE kit_order_line (
  line_id VARCHAR2(20) PRIMARY KEY,
  order_id VARCHAR2(20) NOT NULL REFERENCES kit_order,
  cost_type VARCHAR2(48) NOT NULL,
  quantity NUMBER NOT NULL CHECK (quantity > 0),
  unit_cost_usd NUMBER NOT NULL CHECK (unit_cost_usd >= 0)
)
/
CREATE TABLE kit_route_stop (
  stop_id VARCHAR2(20) PRIMARY KEY,
  order_id VARCHAR2(20) NOT NULL REFERENCES kit_order,
  site_id VARCHAR2(16) NOT NULL REFERENCES readiness_site,
  stop_number NUMBER NOT NULL,
  milestone VARCHAR2(80) NOT NULL,
  planned_hour NUMBER NOT NULL,
  UNIQUE (order_id, stop_number)
)
/
CREATE TABLE requirement_source (
  requirement_id VARCHAR2(32) REFERENCES design_requirement,
  document_id VARCHAR2(32) REFERENCES engineering_document,
  PRIMARY KEY (requirement_id, document_id)
)
/
CREATE TABLE operations_agent_run (
  run_id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id VARCHAR2(128) NOT NULL,
  recorded_at TIMESTAMP DEFAULT SYSTIMESTAMP NOT NULL,
  response CLOB NOT NULL
)
/
CREATE PROPERTY GRAPH engineering_network
  VERTEX TABLES (
    cooling_design KEY (design_id) LABEL design PROPERTIES (design_id, design_name),
    design_requirement KEY (requirement_id) LABEL requirement PROPERTIES (requirement_id, requirement_name),
    engineering_document KEY (document_id) LABEL evidence PROPERTIES (document_id, title)
  )
  EDGE TABLES (
    design_requires KEY (design_id, requirement_id)
      SOURCE KEY (design_id) REFERENCES cooling_design (design_id)
      DESTINATION KEY (requirement_id) REFERENCES design_requirement (requirement_id)
      LABEL requires NO PROPERTIES,
    requirement_source KEY (requirement_id, document_id)
      SOURCE KEY (requirement_id) REFERENCES design_requirement (requirement_id)
      DESTINATION KEY (document_id) REFERENCES engineering_document (document_id)
      LABEL cites NO PROPERTIES
  )
/
CREATE OR REPLACE JSON RELATIONAL DUALITY VIEW kit_order_dv AS
SELECT JSON {
  '_id': o.order_id,
  'programId': o.program_id,
  'supplierId': o.supplier_id,
  'status': o.order_status,
  'lines': [
    SELECT JSON { '_id': l.line_id, 'type': l.cost_type, 'quantity': l.quantity, 'unitCostUsd': l.unit_cost_usd }
    FROM kit_order_line l WHERE l.order_id = o.order_id
  ],
  'route': [
    SELECT JSON { '_id': s.stop_id, 'siteId': s.site_id, 'sequence': s.stop_number, 'milestone': s.milestone, 'plannedHour': s.planned_hour }
    FROM kit_route_stop s WHERE s.order_id = o.order_id
  ]
}
FROM kit_order o
/
CREATE OR REPLACE VIEW gold_kit_order AS
SELECT o.order_id, o.order_status, p.change_id, p.kits_required, p.budget_usd,
       p.delivery_due_hour, s.supplier_name,
       (SELECT SUM(l.quantity * l.unit_cost_usd) FROM kit_order_line l WHERE l.order_id = o.order_id) AS total_usd,
       (SELECT MAX(r.planned_hour) FROM kit_route_stop r WHERE r.order_id = o.order_id) AS eta_hour
FROM kit_order o
JOIN cooling_program p ON p.program_id = o.program_id
JOIN supplier_scenario s ON s.supplier_id = o.supplier_id
/
COMMENT ON TABLE thermal_notice IS 'Engineering incident and validation signals. Optional event IDs link notices to measured telemetry.'
/
COMMENT ON TABLE cooling_design IS 'Cooling alternatives and supporting engineering specifications. Added mass is in kilograms.'
/
COMMENT ON TABLE gold_kit_order IS 'Prepared order scenarios including cost, circuit deadline and planned arrival. Order status distinguishes a draft scenario from a commitment.'
/
CREATE TABLE readiness_zone (
  zone_id VARCHAR2(16) PRIMARY KEY,
  site_id VARCHAR2(16) NOT NULL REFERENCES readiness_site,
  zone_name VARCHAR2(150) NOT NULL,
  boundary SDO_GEOMETRY NOT NULL
)
/

CREATE TABLE asterion_dataset_job (
  job_id VARCHAR2(36) PRIMARY KEY,
  operation VARCHAR2(12) NOT NULL,
  status VARCHAR2(12) NOT NULL,
  started_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
  finished_at TIMESTAMP WITH TIME ZONE,
  error VARCHAR2(500)
)
/
CREATE TABLE asterion_dataset_state (
  state_id NUMBER(1) PRIMARY KEY CHECK (state_id = 1),
  source VARCHAR2(12) NOT NULL,
  changed_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
)
/
CREATE TABLE engineering_document_chunk (
  document_id VARCHAR2(32) REFERENCES engineering_document,
  chunk_number NUMBER NOT NULL,
  section_title VARCHAR2(160) NOT NULL,
  passage VARCHAR2(1600) NOT NULL,
  embedding VECTOR(384, FLOAT32),
  PRIMARY KEY(document_id, chunk_number)
)
/
CREATE TABLE cooling_drawing (
  drawing_id VARCHAR2(32) PRIMARY KEY,
  design_id VARCHAR2(16) NOT NULL REFERENCES cooling_design,
  drawing_title VARCHAR2(150) NOT NULL,
  drawing_kind VARCHAR2(32) NOT NULL,
  drawing_path VARCHAR2(120) NOT NULL UNIQUE,
  image_vector VECTOR
)
/
CREATE TABLE test_session (
  session_id VARCHAR2(32) PRIMARY KEY,
  race_id VARCHAR2(16) NOT NULL REFERENCES race_session,
  car_id VARCHAR2(16) NOT NULL,
  design_id VARCHAR2(16) NOT NULL REFERENCES cooling_design,
  circuit VARCHAR2(120) NOT NULL,
  conditions VARCHAR2(120) NOT NULL,
  UNIQUE(race_id, car_id)
)
/
CREATE TABLE workshop_staff (
  staff_id VARCHAR2(16) PRIMARY KEY,
  staff_name VARCHAR2(80) NOT NULL,
  qualifications VARCHAR2(160) NOT NULL,
  eligibility VARCHAR2(32) NOT NULL
)
/
CREATE TABLE staffing_assignment (
  assignment_id VARCHAR2(24) PRIMARY KEY,
  program_id VARCHAR2(16) NOT NULL REFERENCES cooling_program,
  staff_id VARCHAR2(16) NOT NULL REFERENCES workshop_staff,
  role_name VARCHAR2(120) NOT NULL,
  approval_status VARCHAR2(48) NOT NULL
)
/
CREATE TABLE kit_inspection (
  inspection_id VARCHAR2(24) PRIMARY KEY,
  kit_id VARCHAR2(16) NOT NULL REFERENCES cooling_kit,
  test_name VARCHAR2(80) NOT NULL,
  outcome VARCHAR2(32) NOT NULL,
  measured_value NUMBER,
  unit VARCHAR2(16) NOT NULL,
  reviewer_id VARCHAR2(16) REFERENCES workshop_staff
)
/
CREATE TABLE approval_event (
  approval_id VARCHAR2(24) PRIMARY KEY,
  program_id VARCHAR2(16) NOT NULL REFERENCES cooling_program,
  order_id VARCHAR2(20) NOT NULL REFERENCES kit_order,
  approval_type VARCHAR2(80) NOT NULL,
  outcome VARCHAR2(32) NOT NULL,
  reviewer_id VARCHAR2(16) REFERENCES workshop_staff,
  decision_hour NUMBER
)
/
CREATE TABLE supplier_history (
  update_id VARCHAR2(64) PRIMARY KEY,
  supplier_id VARCHAR2(16) NOT NULL REFERENCES supplier_scenario,
  projected_arrival_hour NUMBER NOT NULL,
  reason VARCHAR2(500) NOT NULL,
  changed_at TIMESTAMP NOT NULL
)
/
CREATE TABLE asterion_model_state (
  state_id NUMBER(1) PRIMARY KEY CHECK (state_id = 1),
  dataset_at TIMESTAMP WITH TIME ZONE NOT NULL
)
/
CREATE TABLE asterion_dataset_guard (guard_id NUMBER PRIMARY KEY)
/
COMMENT ON TABLE kit_inspection IS 'Per-kit measurements and inspection dispositions; pending inspections have no measurements.'
/
COMMENT ON TABLE staffing_assignment IS 'Qualified inspection staffing, candidates and approval status by engineering program.'
/
COMMENT ON TABLE approval_event IS 'Engineering release and staffing decisions linked to engineering program and kit order.'
/
CREATE TABLE kit_route_option (
  option_id VARCHAR2(24) PRIMARY KEY,
  program_id VARCHAR2(16) NOT NULL REFERENCES cooling_program,
  option_name VARCHAR2(120) NOT NULL,
  origin_site VARCHAR2(16) NOT NULL REFERENCES readiness_site,
  inspection_site VARCHAR2(16) NOT NULL REFERENCES readiness_site,
  destination_site VARCHAR2(16) NOT NULL REFERENCES readiness_site,
  eta_hour NUMBER NOT NULL,
  free_kits NUMBER NOT NULL,
  planning_status VARCHAR2(80) NOT NULL
)
/
