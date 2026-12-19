BEGIN
  FOR m IN (SELECT model_name FROM user_mining_models WHERE model_name IN (
    'ASTERION_THERMAL_FORECAST', 'ASTERION_THERMAL_RISK', 'ASTERION_THERMAL_REGIMES', 'ASTERION_FORECAST_1', 'ASTERION_FORECAST_10', 'ASTERION_RISK_1', 'ASTERION_RISK_10')) LOOP
    DBMS_DATA_MINING.DROP_MODEL(m.model_name);
  END LOOP;
END;
/
CREATE OR REPLACE VIEW thermal_model_features AS
SELECT t.event_id, t.race_id, t.car_id, t.elapsed_min, t.coolant_c, t.requested_power_pct, r.ambient_c, NVL(s.design_id, 'A') AS installed_design,
       t.coolant_c - LAG(t.coolant_c) OVER (PARTITION BY t.race_id, t.car_id ORDER BY t.elapsed_min) AS rise_c,
       CASE WHEN LEAD(t.elapsed_min, 5) OVER (PARTITION BY t.race_id, t.car_id ORDER BY t.elapsed_min)
               = t.elapsed_min + 5
            THEN LEAD(t.coolant_c, 5) OVER (PARTITION BY t.race_id, t.car_id ORDER BY t.elapsed_min)
       END AS future_c,
       CASE WHEN LEAD(t.elapsed_min, 1) OVER (PARTITION BY t.race_id, t.car_id ORDER BY t.elapsed_min)
               = t.elapsed_min + 1
            THEN LEAD(t.coolant_c, 1) OVER (PARTITION BY t.race_id, t.car_id ORDER BY t.elapsed_min)
       END AS future_c_1,
       CASE WHEN LEAD(t.elapsed_min, 10) OVER (PARTITION BY t.race_id, t.car_id ORDER BY t.elapsed_min)
               = t.elapsed_min + 10
            THEN LEAD(t.coolant_c, 10) OVER (PARTITION BY t.race_id, t.car_id ORDER BY t.elapsed_min)
       END AS future_c_10,
       t.temp_limit_c
FROM gold_telemetry t JOIN race_session r ON r.race_id = t.race_id
LEFT JOIN test_session s ON s.race_id = t.race_id AND s.car_id = t.car_id
WHERE r.phase IN ('COMPLETED', 'TEST')
/
CREATE OR REPLACE VIEW thermal_model_training_features AS
SELECT f.* FROM thermal_model_features f
WHERE f.race_id IN ('R-221','R-229','T-184','T-191','T-198')
   OR (f.race_id = 'PREV' AND f.car_id = 'AR-01'
       AND NOT EXISTS (SELECT 1 FROM thermal_model_features h
                       WHERE h.race_id IN ('R-221','R-229','T-184','T-191','T-198')))
/
CREATE OR REPLACE VIEW thermal_model_train AS
SELECT event_id, elapsed_min, coolant_c, requested_power_pct, ambient_c, installed_design, rise_c, future_c
FROM thermal_model_training_features
WHERE rise_c IS NOT NULL AND future_c IS NOT NULL
/
CREATE OR REPLACE VIEW thermal_risk_train AS
SELECT event_id, elapsed_min, coolant_c, requested_power_pct, ambient_c, installed_design, rise_c,
       CASE WHEN future_c > temp_limit_c THEN 'OVER_LIMIT' ELSE 'WITHIN_LIMIT' END AS risk
FROM thermal_model_training_features
WHERE rise_c IS NOT NULL AND future_c IS NOT NULL
/
DECLARE
  n NUMBER;
  settings DBMS_DATA_MINING.SETTING_LIST;
BEGIN
  SELECT COUNT(*) INTO n FROM user_mining_models WHERE model_name = 'ASTERION_THERMAL_FORECAST';
  IF n = 0 THEN
    settings('ALGO_NAME') := 'ALGO_GENERALIZED_LINEAR_MODEL';
    DBMS_DATA_MINING.CREATE_MODEL2(
      model_name => 'ASTERION_THERMAL_FORECAST',
      mining_function => DBMS_DATA_MINING.REGRESSION,
      data_query => 'SELECT * FROM thermal_model_train',
      set_list => settings,
      case_id_column_name => 'EVENT_ID',
      target_column_name => 'FUTURE_C'
    );
  END IF;
  SELECT COUNT(*) INTO n FROM user_mining_models WHERE model_name = 'ASTERION_THERMAL_RISK';
  IF n = 0 THEN
    settings('ALGO_NAME') := 'ALGO_RANDOM_FOREST';
    DBMS_DATA_MINING.CREATE_MODEL2(
      model_name => 'ASTERION_THERMAL_RISK',
      mining_function => DBMS_DATA_MINING.CLASSIFICATION,
      data_query => 'SELECT * FROM thermal_risk_train',
      set_list => settings,
      case_id_column_name => 'EVENT_ID',
      target_column_name => 'RISK'
    );
  END IF;
END;
/
CREATE OR REPLACE VIEW thermal_regime_train AS
SELECT event_id, coolant_c, requested_power_pct, rise_c
FROM thermal_model_training_features
WHERE rise_c IS NOT NULL
/
DECLARE
  found NUMBER;
  settings DBMS_DATA_MINING.SETTING_LIST;
BEGIN
  SELECT COUNT(*) INTO found FROM user_mining_models WHERE model_name = 'ASTERION_THERMAL_REGIMES';
  IF found = 0 THEN
    settings('ALGO_NAME') := 'ALGO_KMEANS';
    settings('CLUS_NUM_CLUSTERS') := '3';
    DBMS_DATA_MINING.CREATE_MODEL2(
      model_name => 'ASTERION_THERMAL_REGIMES',
      mining_function => DBMS_DATA_MINING.CLUSTERING,
      data_query => 'SELECT * FROM thermal_regime_train',
      set_list => settings,
      case_id_column_name => 'EVENT_ID'
    );
  END IF;
END;
/

DECLARE
  settings DBMS_DATA_MINING.SETTING_LIST;
  PROCEDURE ensure_horizon(horizon NUMBER, p_model_name VARCHAR2, mining_function VARCHAR2, algorithm VARCHAR2) IS
    found NUMBER;
    future_column VARCHAR2(30) := 'FUTURE_C_' || horizon;
    selected_target VARCHAR2(30);
    expression VARCHAR2(120);
  BEGIN
    SELECT COUNT(*) INTO found FROM user_mining_models WHERE model_name = p_model_name;
    IF found > 0 THEN RETURN; END IF;
    settings('ALGO_NAME') := algorithm;
    IF mining_function = DBMS_DATA_MINING.CLASSIFICATION THEN
      selected_target := 'RISK';
      expression := 'CASE WHEN ' || future_column || ' > temp_limit_c THEN ''OVER_LIMIT'' ELSE ''WITHIN_LIMIT'' END AS risk';
    ELSE
      selected_target := 'FUTURE_C';
      expression := future_column || ' AS future_c';
    END IF;
    DBMS_DATA_MINING.CREATE_MODEL2(
      model_name => p_model_name,
      mining_function => mining_function,
      data_query => 'SELECT event_id, elapsed_min, coolant_c, requested_power_pct, ambient_c, installed_design, rise_c, ' ||
        expression || ' FROM thermal_model_training_features WHERE rise_c IS NOT NULL AND ' ||
        future_column || ' IS NOT NULL',
      set_list => settings,
      case_id_column_name => 'EVENT_ID',
      target_column_name => selected_target
    );
  END;
BEGIN
  ensure_horizon(1, 'ASTERION_FORECAST_1', DBMS_DATA_MINING.REGRESSION, 'ALGO_GENERALIZED_LINEAR_MODEL');
  ensure_horizon(10, 'ASTERION_FORECAST_10', DBMS_DATA_MINING.REGRESSION, 'ALGO_GENERALIZED_LINEAR_MODEL');
  ensure_horizon(1, 'ASTERION_RISK_1', DBMS_DATA_MINING.CLASSIFICATION, 'ALGO_RANDOM_FOREST');
  ensure_horizon(10, 'ASTERION_RISK_10', DBMS_DATA_MINING.CLASSIFICATION, 'ALGO_RANDOM_FOREST');
END;
/
