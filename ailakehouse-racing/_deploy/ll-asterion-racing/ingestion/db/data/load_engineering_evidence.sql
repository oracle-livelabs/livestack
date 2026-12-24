-- One page per original Foundation PDF. Safe to reapply as PG.
SET DEFINE OFF
CREATE TABLE IF NOT EXISTS aiel_engineering_docs (
  doc_name VARCHAR2(64) PRIMARY KEY, passage VARCHAR2(4000) NOT NULL,
  embedding VECTOR(384,FLOAT32)
);
DECLARE
  source_tables NUMBER;
BEGIN
  SELECT COUNT(*) INTO source_tables FROM user_tables WHERE table_name='PRODUCT_VECTOR_STORE';
  IF source_tables=1 THEN
    -- The host warehouse loader has already read the original PDF passages from CSV.
    EXECUTE IMMEDIATE q'[
      MERGE INTO aiel_engineering_docs d
      USING (SELECT doc_name, CAST(chunk_text AS VARCHAR2(4000)) passage
             FROM product_vector_store
             WHERE doc_name IN ('ENG-RPT-01.pdf','SPEC-B.pdf','TP-B-01.pdf')
               AND TO_NUMBER(chunk_offset)=0) s
      ON (d.doc_name=s.doc_name)
      WHEN MATCHED THEN UPDATE SET d.passage=s.passage, d.embedding=NULL
        WHERE d.passage<>s.passage
      WHEN NOT MATCHED THEN INSERT(doc_name,passage) VALUES(s.doc_name,s.passage)
    ]';
  ELSE
    -- Standalone app seed path has no warehouse loader. Use the same three extracted passages.
    MERGE INTO aiel_engineering_docs d
    USING (SELECT 'ENG-RPT-01.pdf' doc_name, q'~ENG-RPT-01 At car 01, lap 46, fuel-pump temperature was 138 °C versus a 125 °C operating limit. Pressure fell to 3.2 bar and flow to 74 L/h. Both cars reduced power. These observations support investigation; the trace alone does not establish a mechanical root cause.~' passage FROM dual) s
    ON (d.doc_name=s.doc_name)
    WHEN MATCHED THEN UPDATE SET d.passage=s.passage, d.embedding=NULL WHERE d.passage<>s.passage
    WHEN NOT MATCHED THEN INSERT(doc_name,passage) VALUES(s.doc_name,s.passage);
    MERGE INTO aiel_engineering_docs d
    USING (SELECT 'SPEC-B.pdf' doc_name, q'~SPEC-B Compare designs under the same race conditions. Design A peaks at 112 percent of the operating limit. B peaks at 96 percent and adds 0.4 kg. C peaks at 94 percent and adds 1.1 kg. Select the lightest design that meets the limit. EC-204 records engineering approval of B for sourcing. B requires the revised mounting bracket.~' passage FROM dual) s
    ON (d.doc_name=s.doc_name)
    WHEN MATCHED THEN UPDATE SET d.passage=s.passage, d.embedding=NULL WHERE d.passage<>s.passage
    WHEN NOT MATCHED THEN INSERT(doc_name,passage) VALUES(s.doc_name,s.passage);
    MERGE INTO aiel_engineering_docs d
    USING (SELECT 'TP-B-01.pdf' doc_name, q'~TP-B-01 For Design B, each completed kit requires a mounting inspection and a leak test before human engineering release. A required check and a recorded result are distinct. A failed result is recorded evidence. If this plan is missing from the scoped source lookup, report the gap.~' passage FROM dual) s
    ON (d.doc_name=s.doc_name)
    WHEN MATCHED THEN UPDATE SET d.passage=s.passage, d.embedding=NULL WHERE d.passage<>s.passage
    WHEN NOT MATCHED THEN INSERT(doc_name,passage) VALUES(s.doc_name,s.passage);
  END IF;
END;
/
DECLARE
  models NUMBER;
BEGIN
  SELECT COUNT(*) INTO models FROM user_mining_models WHERE model_name='ALL_MINILM_L12_V2';
  IF models=1 THEN
    EXECUTE IMMEDIATE 'UPDATE aiel_engineering_docs SET embedding=VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING passage AS DATA) WHERE embedding IS NULL';
  ELSE
    DBMS_OUTPUT.PUT_LINE('Engineering passages loaded. Reapply load_engineering_evidence.sql after the embedding model is available.');
  END IF;
END;
/
COMMIT;

-- Four ontology triples plus the two check-to-plan references supplied in PG.
CREATE TABLE IF NOT EXISTS aiel_engineering_nodes (name VARCHAR2(64) PRIMARY KEY);
CREATE TABLE IF NOT EXISTS aiel_engineering_edges (
  subject VARCHAR2(64) REFERENCES aiel_engineering_nodes(name),
  relation VARCHAR2(32), target VARCHAR2(64) REFERENCES aiel_engineering_nodes(name),
  PRIMARY KEY(subject, relation, target)
);
CREATE OR REPLACE VIEW aiel_engineering_triples (subject,relation,target) AS
  SELECT design, 'requires_part', part_id FROM aiel_requirements
  UNION SELECT design, 'requires_check', check_name FROM aiel_requirements
  UNION SELECT check_name, 'documented_in', plan_id FROM aiel_requirements
  UNION SELECT 'Mounting inspection', 'requires', 'Inspection qualification' FROM dual;
MERGE INTO aiel_engineering_nodes n USING (
  SELECT subject name FROM aiel_engineering_triples UNION SELECT target FROM aiel_engineering_triples
) s ON (s.name=n.name) WHEN NOT MATCHED THEN INSERT(name) VALUES(s.name);
MERGE INTO aiel_engineering_edges e USING aiel_engineering_triples s
ON (e.subject=s.subject AND e.relation=s.relation AND e.target=s.target)
WHEN NOT MATCHED THEN INSERT(subject,relation,target) VALUES(s.subject,s.relation,s.target);
COMMIT;
CREATE OR REPLACE PROPERTY GRAPH aiel_engineering_graph
  VERTEX TABLES (aiel_engineering_nodes KEY(name) LABEL item PROPERTIES(name))
  EDGE TABLES (aiel_engineering_edges KEY(subject,relation,target)
    SOURCE KEY(subject) REFERENCES aiel_engineering_nodes(name)
    DESTINATION KEY(target) REFERENCES aiel_engineering_nodes(name)
    LABEL dependency PROPERTIES(relation));
