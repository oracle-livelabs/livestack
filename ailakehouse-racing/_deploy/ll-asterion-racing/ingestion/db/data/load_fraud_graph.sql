/* Minimum synthetic sourcing review for the Gen2 graph contract. */
SET SERVEROUTPUT ON
SET DEFINE OFF
PROMPT Loading gold-data returns relationship graph...
DELETE FROM returns_case_entities;
DELETE FROM returns_relationships;
DELETE FROM returns_cases;
DELETE FROM returns_entities;
INSERT INTO returns_entities (entity_id, entity_key, display_name, entity_type, review_score, review_level, region, city, channel, total_amount, event_count, is_confirmed_returns) VALUES (1, 'ASTERION-ORDER-1', 'Bracket sourcing record', 'order', 0, 'low', 'OH', 'Columbus', 'order_service', 0, 1, 0);
INSERT INTO returns_entities (entity_id, entity_key, display_name, entity_type, review_score, review_level, region, city, channel, total_amount, event_count, is_confirmed_returns) VALUES (2, 'SKU-100001', 'BRACKET-B', 'product', 0, 'low', 'OH', 'Columbus', 'order_service', 0, 1, 0);
INSERT INTO returns_cases (case_id, case_ref, case_type, status, review_score, loss_amount, event_count) VALUES (1, 'ASTERION-SOURCING-1', 'Synthetic bracket sourcing review', 'monitoring', 0, 0, 1);
INSERT INTO returns_relationships (relationship_id, from_entity, to_entity, relationship_type, strength, event_count, total_amount) VALUES (1, 1, 2, 'same_product', 1, 1, 0);
INSERT INTO returns_case_entities (case_entity_id, case_id, entity_id, role, evidence_score) VALUES (1, 1, 1, 'shared_order', 0);
INSERT INTO returns_case_entities (case_entity_id, case_id, entity_id, role, evidence_score) VALUES (2, 1, 2, 'seed', 0);
COMMIT;
