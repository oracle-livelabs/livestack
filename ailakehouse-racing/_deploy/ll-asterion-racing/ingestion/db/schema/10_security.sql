CREATE TABLE workshop_order_access (
  persona VARCHAR2(32) NOT NULL,
  program_id VARCHAR2(16) NOT NULL REFERENCES cooling_program,
  PRIMARY KEY (persona, program_id)
)
/
CREATE OR REPLACE FUNCTION racing_order_scope (
  object_schema VARCHAR2,
  object_name VARCHAR2
) RETURN VARCHAR2 AUTHID DEFINER IS
  persona VARCHAR2(64) := SYS_CONTEXT('USERENV', 'CLIENT_IDENTIFIER');
BEGIN
  IF persona IS NULL OR persona = 'ASTERION_OPERATOR' THEN
    RETURN '1 = 1';
  END IF;
  IF persona NOT IN ('ASTERION_ENGINEERING', 'ASTERION_SOURCING', 'ASTERION_LOGISTICS') THEN
    RETURN '1 = 0';
  END IF;
  RETURN 'program_id IN (SELECT a.program_id FROM workshop_order_access a '
      || 'WHERE a.persona = SYS_CONTEXT(''USERENV'', ''CLIENT_IDENTIFIER''))';
END;
/
DECLARE
  policy_count NUMBER;
BEGIN
  SELECT COUNT(*) INTO policy_count
  FROM user_policies WHERE object_name = 'KIT_ORDER' AND policy_name = 'ASTERION_ORDER_SCOPE';
  IF policy_count = 0 THEN
    DBMS_RLS.ADD_POLICY(
      object_schema => USER, object_name => 'KIT_ORDER', policy_name => 'ASTERION_ORDER_SCOPE',
      function_schema => USER, policy_function => 'RACING_ORDER_SCOPE',
      statement_types => 'SELECT,INSERT,UPDATE,DELETE', update_check => TRUE
    );
  END IF;
END;
/
