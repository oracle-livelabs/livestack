-- Run as the supplier schema or from the source container with CURRENT_SCHEMA set.
DECLARE
  n NUMBER;
BEGIN
  SELECT COUNT(*) INTO n FROM all_tables
  WHERE owner = SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA')
    AND table_name = 'SUPPLIER_SHIPMENT_UPDATE';
  IF n = 0 THEN
    EXECUTE IMMEDIATE 'CREATE TABLE supplier_shipment_update (
      update_id VARCHAR2(64) PRIMARY KEY,
      supplier_id VARCHAR2(16) NOT NULL,
      projected_arrival_hour NUMBER NOT NULL,
      reason VARCHAR2(500) NOT NULL,
      changed_at TIMESTAMP NOT NULL)';
  END IF;
  SELECT COUNT(*) INTO n FROM all_log_groups
  WHERE owner = SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA')
    AND table_name = 'SUPPLIER_SHIPMENT_UPDATE' AND log_group_type = 'ALL COLUMN LOGGING';
  IF n = 0 THEN
    EXECUTE IMMEDIATE 'ALTER TABLE supplier_shipment_update ADD SUPPLEMENTAL LOG DATA (ALL) COLUMNS';
  END IF;
END;
/
MERGE INTO supplier_shipment_update t
USING (SELECT 'SHIP-196-01' AS update_id FROM dual) s ON (s.update_id = t.update_id)
WHEN NOT MATCHED THEN INSERT (update_id, supplier_id, projected_arrival_hour, reason, changed_at)
VALUES ('SHIP-196-01', '196-VELA', 105, 'Carrier rebooked after bench hold', TIMESTAMP '2025-04-12 08:00:00');
MERGE INTO supplier_shipment_update t
USING (SELECT 'SHIP-196-02' AS update_id FROM dual) s ON (s.update_id = t.update_id)
WHEN NOT MATCHED THEN INSERT (update_id, supplier_id, projected_arrival_hour, reason, changed_at)
VALUES ('SHIP-196-02', '196-VELA', 110, 'Pressure test failed; release and dispatch blocked', TIMESTAMP '2025-04-12 11:30:00');
MERGE INTO supplier_shipment_update t
USING (SELECT 'SHIP-201-01' AS update_id FROM dual) s ON (s.update_id = t.update_id)
WHEN NOT MATCHED THEN INSERT (update_id, supplier_id, projected_arrival_hour, reason, changed_at)
VALUES ('SHIP-201-01', '201-LUMEN', 95, 'Reserve staging booked', TIMESTAMP '2025-04-19 08:00:00');
MERGE INTO supplier_shipment_update t
USING (SELECT 'SHIP-201-02' AS update_id FROM dual) s ON (s.update_id = t.update_id)
WHEN NOT MATCHED THEN INSERT (update_id, supplier_id, projected_arrival_hour, reason, changed_at)
VALUES ('SHIP-201-02', '201-LUMEN', 93, 'Carrier confirmed expedited circuit slot', TIMESTAMP '2025-04-19 12:30:00');
COMMIT;
