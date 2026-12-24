CREATE TABLE IF NOT EXISTS aiel_pump_source (
    case_id      VARCHAR2(40),
    car_id       VARCHAR2(8),
    lap_no       INTEGER,
    pump_temp_c  NUMBER,
    limit_c      NUMBER,
    pressure_bar NUMBER(38,1),
    flow_lph     NUMBER,
    PRIMARY KEY (case_id, car_id, lap_no)
);

CREATE TABLE IF NOT EXISTS aiel_sims (
    design    VARCHAR2(8) PRIMARY KEY,
    peak_pct  NUMBER,
    added_kg  NUMBER,
    source_id VARCHAR2(30)
);

CREATE TABLE IF NOT EXISTS aiel_requirements (
    design     VARCHAR2(8),
    part_id    VARCHAR2(30),
    check_name VARCHAR2(40),
    plan_id    VARCHAR2(30),
    PRIMARY KEY (design, check_name)
);

MERGE INTO aiel_sims t
USING (
    SELECT 'A' AS design, 112 AS peak_pct,
           0 AS added_kg, 'SIM-A' AS source_id FROM dual
    UNION ALL
    SELECT 'B', 96, 0.4, 'SIM-B' FROM dual
    UNION ALL
    SELECT 'C', 94, 1.1, 'SIM-C' FROM dual
) s
ON (t.design = s.design)
WHEN MATCHED THEN UPDATE SET
    t.peak_pct = s.peak_pct,
    t.added_kg = s.added_kg,
    t.source_id = s.source_id
WHEN NOT MATCHED THEN INSERT
    (design, peak_pct, added_kg, source_id)
VALUES
    (s.design, s.peak_pct, s.added_kg, s.source_id);

MERGE INTO aiel_requirements t
USING (
    SELECT 'B' AS design, 'BRACKET-B' AS part_id,
           'Mounting inspection' AS check_name,
           'TP-B-01' AS plan_id FROM dual
    UNION ALL
    SELECT 'B', 'BRACKET-B', 'Leak test', 'TP-B-01'
    FROM dual
) s
ON (t.design = s.design AND t.check_name = s.check_name)
WHEN MATCHED THEN UPDATE SET
    t.part_id = s.part_id,
    t.plan_id = s.plan_id
WHEN NOT MATCHED THEN INSERT
    (design, part_id, check_name, plan_id)
VALUES
    (s.design, s.part_id, s.check_name, s.plan_id);

COMMIT;