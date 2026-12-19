DECLARE
  existing_model NUMBER;
  staging_error NUMBER;
BEGIN
  SELECT COUNT(*) INTO existing_model FROM user_mining_models
  WHERE model_name = 'ALL_MINILM_L12_V2';
  IF existing_model = 0 THEN
    IF :model_url IS NOT NULL THEN
      BEGIN
        DBMS_CLOUD.GET_OBJECT(
          credential_name => NULL,
          object_uri => :model_url,
          directory_name => 'DATA_PUMP_DIR',
          file_name => 'all_MiniLM_L12_v2.onnx'
        );
      EXCEPTION WHEN OTHERS THEN
        staging_error := SQLCODE;
      END;
    END IF;
    -- PeakGear retries the model load from the existing directory file when staging fails.
    BEGIN
      DBMS_VECTOR.LOAD_ONNX_MODEL(
        directory => 'DATA_PUMP_DIR',
        file_name => 'all_MiniLM_L12_v2.onnx',
        model_name => 'ALL_MINILM_L12_V2',
        metadata => JSON('{"function":"embedding","embeddingOutput":"embedding","input":{"input":["DATA"]}}')
      );
    EXCEPTION WHEN OTHERS THEN
      RAISE_APPLICATION_ERROR(-20041, 'MiniLM load failed (SQLCODE ' || SQLCODE ||
        ', download SQLCODE ' || COALESCE(TO_CHAR(staging_error), 'none') || ')');
    END;
  END IF;
END;
/
