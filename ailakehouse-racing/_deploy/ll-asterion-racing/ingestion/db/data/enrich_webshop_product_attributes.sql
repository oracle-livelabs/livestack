/*
 * enrich_webshop_product_attributes.sql
 * Adds explainable engineering categories for hybrid webshop search.
 * Color is initialized as unknown here and refreshed from image embeddings by
 * the webshop service when the image index is built.
 */

SET SERVEROUTPUT ON
SET DEFINE OFF
PROMPT Enriching webshop product attributes...

DECLARE
    v_count NUMBER := 0;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM user_tables
    WHERE table_name = 'WEBSHOP_PRODUCT_ATTRIBUTES';

    IF v_count = 0 THEN
        EXECUTE IMMEDIATE '
            CREATE TABLE webshop_product_attributes (
                product_id            NUMBER PRIMARY KEY REFERENCES products(product_id),
                color_family          VARCHAR2(40) DEFAULT ''unknown'' NOT NULL,
                product_type          VARCHAR2(80) NOT NULL,
                source_image_filename VARCHAR2(500),
                color_confidence      NUMBER(8,6),
                updated_at            TIMESTAMP DEFAULT SYSTIMESTAMP
            )
        ';
    END IF;
END;
/

DECLARE
    v_count NUMBER := 0;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM user_indexes
    WHERE index_name = 'IDX_WEB_ATTR_COLOR';

    IF v_count = 0 THEN
        EXECUTE IMMEDIATE 'CREATE INDEX idx_web_attr_color ON webshop_product_attributes(color_family)';
    END IF;

    SELECT COUNT(*) INTO v_count
    FROM user_indexes
    WHERE index_name = 'IDX_WEB_ATTR_TYPE';

    IF v_count = 0 THEN
        EXECUTE IMMEDIATE 'CREATE INDEX idx_web_attr_type ON webshop_product_attributes(product_type)';
    END IF;
END;
/

MERGE INTO webshop_product_attributes a
USING (
    SELECT p.product_id,
           LOWER(NVL(p.subcategory, p.category)) AS product_type
    FROM products p
    WHERE p.is_active = 1
) src
ON (a.product_id = src.product_id)
WHEN MATCHED THEN
    UPDATE SET a.product_type = src.product_type,
               a.updated_at = SYSTIMESTAMP
WHEN NOT MATCHED THEN
    INSERT (product_id, color_family, product_type, updated_at)
    VALUES (src.product_id, 'unknown', src.product_type, SYSTIMESTAMP);

COMMIT;

DECLARE
    v_rows NUMBER := 0;
BEGIN
    SELECT COUNT(*) INTO v_rows FROM webshop_product_attributes;
    DBMS_OUTPUT.PUT_LINE('Webshop product attributes available: ' || v_rows);
END;
/
