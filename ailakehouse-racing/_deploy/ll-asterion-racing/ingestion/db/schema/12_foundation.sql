CREATE TABLE aiel_pump_source (
  case_id VARCHAR2(40),
  car_id VARCHAR2(8),
  lap_no INTEGER,
  pump_temp_c NUMBER,
  limit_c NUMBER,
  pressure_bar NUMBER,
  flow_lph NUMBER,
  PRIMARY KEY (case_id, car_id, lap_no)
)
/
CREATE TABLE aiel_sims (
  design VARCHAR2(8) PRIMARY KEY,
  peak_pct NUMBER,
  added_kg NUMBER,
  source_id VARCHAR2(30)
)
/
CREATE TABLE aiel_requirements (
  design VARCHAR2(8),
  part_id VARCHAR2(30),
  check_name VARCHAR2(40),
  plan_id VARCHAR2(30),
  PRIMARY KEY (design, check_name)
)
/
COMMENT ON COLUMN aiel_pump_source.pump_temp_c IS 'Fuel-pump temperature in degrees Celsius, keyed by race lap'
/
COMMENT ON COLUMN aiel_sims.peak_pct IS 'Prepared fuel-pump simulation peak as percent of the operating limit. Eligible at 100 or below'
/
COMMENT ON COLUMN aiel_sims.added_kg IS 'Added mass in kilograms. Compare among thermally eligible designs'
/
