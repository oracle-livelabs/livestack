-- Connect as the workshop audit administrator. Replace ASTERION with the provisioned schema when customized.
CREATE AUDIT POLICY asterion_order_access_pol
  ACTIONS SELECT ON ASTERION.KIT_ORDER, INSERT ON ASTERION.KIT_ORDER,
          UPDATE ON ASTERION.KIT_ORDER, DELETE ON ASTERION.KIT_ORDER;
AUDIT POLICY asterion_order_access_pol BY ASTERION;
