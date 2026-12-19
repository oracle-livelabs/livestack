CREATE TABLE kit_stock (
  stock_id VARCHAR(32) PRIMARY KEY, part_id VARCHAR(32) NOT NULL, design_id VARCHAR(16) NOT NULL,
  site_id VARCHAR(16) NOT NULL, program_id VARCHAR(16) NOT NULL,
  available INT NOT NULL, reserved INT NOT NULL
);
INSERT INTO kit_stock VALUES
  ('ST-BRK-E', 'BRK-B', 'B', 'EAST', 'HIST-201', 5, 4),
  ('ST-BRK-W', 'BRK-B', 'B', 'WEST', 'COOL-1', 8, 3),
  ('ST-BRK-D', 'BRK-B', 'B', 'DEPOT', 'COOL-1', 6, 2),
  ('ST-CORE-N', 'CORE-C', 'C', 'BENCH', 'HIST-196', 4, 1),
  ('ST-CORE-D', 'CORE-C', 'C', 'DEPOT', 'HIST-196', 5, 1),
  ('ST-AIR-W', 'AIR-A', 'A', 'WEST', 'HIST-187', 4, 1),
  ('ST-AIR-D', 'AIR-A', 'A', 'DEPOT', 'HIST-187', 3, 0);
