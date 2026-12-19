CREATE OR REPLACE FUNCTION get_race_thermal_evidence RETURN CLOB AUTHID DEFINER AS
  evidence CLOB;
BEGIN
  SELECT JSON_OBJECT(
    'raceId' VALUE r.race_id, 'operatingLimitC' VALUE r.temp_limit_c,
    'peakCoolantC' VALUE MAX(t.coolant_c),
    'overLimitSamples' VALUE SUM(t.is_over_limit),
    'reducedPowerSamples' VALUE SUM(t.is_derated),
    'sourceReportId' VALUE 'ER-101' RETURNING CLOB)
  INTO evidence
  FROM race_session r JOIN gold_telemetry t ON t.race_id = r.race_id
  WHERE r.race_id = 'PREV'
  GROUP BY r.race_id, r.temp_limit_c;
  RETURN evidence;
END;
/
CREATE OR REPLACE FUNCTION get_cooling_readiness RETURN CLOB AUTHID DEFINER AS
  evidence CLOB;
BEGIN
  SELECT JSON_OBJECT('changeId' VALUE p.change_id, 'designId' VALUE p.design_id,
    'sourcingStatus' VALUE p.sourcing_status, 'requiredKits' VALUE p.kits_required,
    'pendingTests' VALUE SUM(CASE WHEN k.mounting_status = 'Pending' OR k.leak_status = 'Pending' THEN 1 ELSE 0 END),
    'released' VALUE SUM(CASE WHEN k.release_status = 'Released' THEN 1 ELSE 0 END),
    'delivered' VALUE SUM(CASE WHEN k.delivery_status = 'Delivered' THEN 1 ELSE 0 END),
    'staffing' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT('person' VALUE w.staff_name, 'status' VALUE a.approval_status) RETURNING CLOB)
      FROM staffing_assignment a JOIN workshop_staff w ON w.staff_id = a.staff_id WHERE a.program_id = p.program_id
    ) FORMAT JSON, 'testPlanId' VALUE 'TP-204' RETURNING CLOB)
  INTO evidence
  FROM cooling_program p LEFT JOIN cooling_kit k ON k.program_id = p.program_id
  WHERE p.program_id = 'COOL-1'
  GROUP BY p.program_id, p.change_id, p.design_id, p.sourcing_status, p.kits_required;
  RETURN evidence;
END;
/
CREATE OR REPLACE FUNCTION get_kit_order_evidence(p_order_id VARCHAR2) RETURN CLOB AUTHID DEFINER AS
  evidence CLOB;
BEGIN
  SELECT JSON_OBJECT(
    'orderId' VALUE o.order_id, 'supplier' VALUE o.supplier_name,
    'status' VALUE o.order_status, 'costUsd' VALUE o.total_usd,
    'budgetUsd' VALUE o.budget_usd, 'plannedArrivalHour' VALUE o.eta_hour,
    'deadlineHour' VALUE o.delivery_due_hour,
    'supplierArrivalHour' VALUE o.supplier_eta_hour, 'supplierOutcome' VALUE o.outcome,
    'supplierChangeId' VALUE o.update_id,
    'physicalTestsPending' VALUE (
      SELECT COUNT(*) FROM cooling_kit k JOIN kit_order ko ON ko.program_id = k.program_id
      WHERE ko.order_id = o.order_id AND (k.mounting_status = 'Pending' OR k.leak_status = 'Pending')
    ),
    'releasedKits' VALUE (
      SELECT COUNT(*) FROM cooling_kit k JOIN kit_order ko ON ko.program_id = k.program_id
      WHERE ko.order_id = o.order_id AND k.release_status = 'Released'
    ),
    'inspectionEvidence' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT('inspectionId' VALUE i.inspection_id, 'kitId' VALUE i.kit_id,
        'test' VALUE i.test_name, 'outcome' VALUE i.outcome, 'measurement' VALUE i.measured_value,
        'unit' VALUE i.unit) ORDER BY i.inspection_id RETURNING CLOB)
      FROM kit_order ko JOIN cooling_kit k ON k.program_id = ko.program_id
      JOIN kit_inspection i ON i.kit_id = k.kit_id WHERE ko.order_id = o.order_id
    ) FORMAT JSON,
    'approvalEvidence' VALUE (
      SELECT JSON_ARRAYAGG(JSON_OBJECT('approvalId' VALUE a.approval_id, 'type' VALUE a.approval_type,
        'outcome' VALUE a.outcome) ORDER BY a.approval_id RETURNING CLOB)
      FROM approval_event a WHERE a.order_id = o.order_id
    ) FORMAT JSON,
    'changeId' VALUE o.change_id RETURNING CLOB
  ) INTO evidence
  FROM gold_kit_order o WHERE o.order_id = p_order_id;
  RETURN evidence;
EXCEPTION
  WHEN NO_DATA_FOUND THEN RETURN '{"status":"not_found"}';
END;
/

CREATE OR REPLACE FUNCTION get_foundation_requirements(p_design VARCHAR2) RETURN CLOB AUTHID DEFINER AS
  evidence CLOB;
BEGIN
  SELECT COALESCE(JSON_ARRAYAGG(
    JSON_OBJECT('design' VALUE design, 'part_id' VALUE part_id,
                'check_name' VALUE check_name, 'plan_id' VALUE plan_id)
    ORDER BY check_name RETURNING CLOB), TO_CLOB('[]'))
  INTO evidence
  FROM aiel_requirements
  WHERE design = p_design;
  RETURN evidence;
END;
/
