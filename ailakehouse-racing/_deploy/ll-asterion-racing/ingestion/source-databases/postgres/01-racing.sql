CREATE TABLE test_sessions (
  session_id TEXT PRIMARY KEY, race_id TEXT NOT NULL, car_id TEXT NOT NULL,
  design_id TEXT NOT NULL, circuit TEXT NOT NULL, conditions TEXT NOT NULL,
  UNIQUE(race_id, car_id)
);
INSERT INTO test_sessions VALUES
  ('PREV-AR-01', 'PREV', 'AR-01', 'A', 'Canonical completed race', 'Heat stress'),
  ('PREV-AR-02', 'PREV', 'AR-02', 'A', 'Canonical completed race', 'Heat stress'),
  ('R-221-AR-01', 'R-221', 'AR-01', 'A', 'Coastal endurance race', 'Coastal wind'),
  ('R-221-AR-02', 'R-221', 'AR-02', 'A', 'Coastal endurance race', 'Coastal wind'),
  ('R-229-AR-01', 'R-229', 'AR-01', 'A', 'Inland heat race', 'Dry heat'),
  ('R-229-AR-02', 'R-229', 'AR-02', 'C', 'Inland heat race', 'Dry heat'),
  ('T-184-AR-01', 'T-184', 'AR-01', 'B', 'Wet shakedown', 'Wet and cool'),
  ('T-184-AR-02', 'T-184', 'AR-02', 'B', 'Wet shakedown', 'Wet and cool'),
  ('T-191-AR-01', 'T-191', 'AR-01', 'A', 'Hot-air inlet validation', 'Bench heat'),
  ('T-191-AR-02', 'T-191', 'AR-02', 'B', 'Hot-air inlet validation', 'Bench heat'),
  ('T-198-AR-01', 'T-198', 'AR-01', 'B', 'Drafting and pit-cycle test', 'Drafting / pit cycle'),
  ('T-198-AR-02', 'T-198', 'AR-02', 'C', 'Drafting and pit-cycle test', 'Drafting / pit cycle'),
  ('R-236-AR-01', 'R-236', 'AR-01', 'A', 'Highland sprint race', 'Dry sprint'),
  ('R-236-AR-02', 'R-236', 'AR-02', 'B', 'Highland sprint race', 'Dry sprint'),
  ('T-203-AR-01', 'T-203', 'AR-01', 'B', 'Independent hot-track evaluation', 'Hot-track holdout'),
  ('T-203-AR-02', 'T-203', 'AR-02', 'C', 'Independent hot-track evaluation', 'Hot-track holdout');
