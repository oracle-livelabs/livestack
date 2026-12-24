-- Preserve the authored component descriptions and index their actual text.
SET DEFINE OFF
DECLARE
  models NUMBER;
BEGIN
  SELECT COUNT(*) INTO models FROM user_mining_models WHERE model_name='ALL_MINILM_L12_V2';
  IF models=1 THEN
    EXECUTE IMMEDIATE q'[
      MERGE INTO product_embeddings pe
      USING (SELECT product_id, SUBSTR(product_name || ' ' || category || ' ' ||
               DBMS_LOB.SUBSTR(description,1200,1),1,1900) passage
             FROM products WHERE tags LIKE 'asterion,%') s
      ON (pe.product_id=s.product_id AND pe.embedding_model='all_MiniLM_L12_v2')
      WHEN MATCHED THEN UPDATE SET pe.embedding_text=s.passage,
        pe.embedding=VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING s.passage AS DATA)
        WHERE pe.embedding IS NULL OR DBMS_LOB.COMPARE(pe.embedding_text,TO_CLOB(s.passage))<>0 OR pe.embedding_text IS NULL
      WHEN NOT MATCHED THEN INSERT(product_id,embedding_text,embedding)
        VALUES(s.product_id,s.passage,VECTOR_EMBEDDING(ALL_MINILM_L12_V2 USING s.passage AS DATA))
    ]';
    COMMIT;
  END IF;
END;
/
