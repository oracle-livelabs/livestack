/*
 * load_products.sql
 * Asterion engineering components
 * Uses PL/SQL to generate volume with variety
 */

SET SERVEROUTPUT ON
PROMPT Loading Asterion components...

DECLARE
    TYPE t_prod IS RECORD (
        bslug VARCHAR2(100),
        pname VARCHAR2(300),
        cat   VARCHAR2(100),
        subcat VARCHAR2(100),
        price NUMBER(10,2),
        cost  NUMBER(10,2),
        wt    NUMBER(8,3),
        tags  VARCHAR2(1000)
    );
    TYPE t_prod_arr IS TABLE OF t_prod;
    v_prods t_prod_arr := t_prod_arr();
    v_brand_id NUMBER;
    v_sku VARCHAR2(50);
    v_idx NUMBER := 0;

    PROCEDURE add_prod(p_slug VARCHAR2, p_name VARCHAR2, p_cat VARCHAR2, p_sub VARCHAR2,
                       p_price NUMBER, p_cost NUMBER, p_wt NUMBER, p_tags VARCHAR2) IS
        v_rec t_prod;
    BEGIN
        v_rec.bslug := p_slug; v_rec.pname := p_name; v_rec.cat := p_cat;
        v_rec.subcat := p_sub; v_rec.price := p_price; v_rec.cost := p_cost;
        v_rec.wt := p_wt; v_rec.tags := p_tags;
        v_prods.EXTEND; v_prods(v_prods.COUNT) := v_rec;
    END;
BEGIN
    -- Use the same components and SKU sequence as the gold seed.
    add_prod('velocityworks', 'Velocityworks BRACKET-B', 'Pump Mounting', 'Pump Mounting', 12.03, 7.91, 0.4, 'asterion,pump-mounting,engineering');
    add_prod('trailforge', 'Trailforge Mounting sleeve series 1', 'Pump Mounting', 'Pump Mounting', 257.07, 204.57, 0.45, 'asterion,pump-mounting,engineering');
    add_prod('velocityworks', 'Velocityworks Fuel Pump Assembly', 'Fuel Delivery', 'Fuel Delivery', 162.66, 69.1, 0.5, 'asterion,fuel-delivery,engineering');
    add_prod('hydrawave', 'Hydrawave Bench adapter series 1', 'Inspection Equipment', 'Inspection Equipment', 25.07, 18.11, 0.55, 'asterion,inspection-equipment,engineering');
    add_prod('trailforge', 'Trailforge Connector housing series 1', 'Electrical Systems', 'Electrical Systems', 46.51, 24.49, 0.6, 'asterion,electrical-systems,engineering');
    add_prod('ironkinetic', 'Ironkinetic Feed line seal series 1', 'Fluid Systems', 'Fluid Systems', 111.68, 77.19, 0.65, 'asterion,fluid-systems,engineering');
    add_prod('canyonridge', 'Canyonridge Alignment pin series 1', 'Workshop Tooling', 'Workshop Tooling', 172.1, 88.75, 0.7, 'asterion,workshop-tooling,engineering');
    add_prod('velocityworks', 'Velocityworks Pump Inlet Adapter', 'Fuel Delivery', 'Fuel Delivery', 283.78, 183.5, 0.75, 'asterion,fuel-delivery,engineering');
    add_prod('trailforge', 'Trailforge Pump Temperature Probe', 'Instrumentation', 'Instrumentation', 29.61, 13.91, 0.8, 'asterion,instrumentation,engineering');
    add_prod('summitpulse', 'Summitpulse Mounting sleeve series 2', 'Pump Mounting', 'Pump Mounting', 141.81, 68.78, 0.85, 'asterion,pump-mounting,engineering');
    add_prod('ironkinetic', 'Ironkinetic Mounting Inspection Gauge', 'Inspection Equipment', 'Inspection Equipment', 163.13, 102.88, 0.9, 'asterion,inspection-equipment,engineering');
    add_prod('ironkinetic', 'Ironkinetic Bench adapter series 2', 'Inspection Equipment', 'Inspection Equipment', 274.41, 217.88, 0.95, 'asterion,inspection-equipment,engineering');
    add_prod('asterion-works', 'Asterion Works Connector housing series 2', 'Electrical Systems', 'Electrical Systems', 122.11, 55.76, 1.0, 'asterion,electrical-systems,engineering');
    add_prod('summitpulse', 'Summitpulse Feed line seal series 2', 'Fluid Systems', 'Fluid Systems', 62.44, 40.15, 1.05, 'asterion,fluid-systems,engineering');
    add_prod('summitpulse', 'Summitpulse Alignment pin series 2', 'Workshop Tooling', 'Workshop Tooling', 477.9, 319.48, 1.1, 'asterion,workshop-tooling,engineering');
    add_prod('ironkinetic', 'Ironkinetic Leak Test Fixture', 'Inspection Equipment', 'Inspection Equipment', 365.59, 251.37, 1.15, 'asterion,inspection-equipment,engineering');
    add_prod('nordcrest', 'Nordcrest Fuel line coupling series 3', 'Fuel Delivery', 'Fuel Delivery', 41.61, 21.33, 1.2, 'asterion,fuel-delivery,engineering');
    add_prod('nordcrest', 'Nordcrest Mounting sleeve series 3', 'Pump Mounting', 'Pump Mounting', 77.98, 48.17, 1.25, 'asterion,pump-mounting,engineering');
    add_prod('nordcrest', 'Nordcrest Sensor harness series 3', 'Instrumentation', 'Instrumentation', 24.54, 13.68, 1.3, 'asterion,instrumentation,engineering');
    add_prod('hydrawave', 'Hydrawave Bench adapter series 3', 'Inspection Equipment', 'Inspection Equipment', 230.76, 146.96, 1.35, 'asterion,inspection-equipment,engineering');
    add_prod('ironkinetic', 'Ironkinetic Connector housing series 3', 'Electrical Systems', 'Electrical Systems', 81.2, 57.22, 1.4, 'asterion,electrical-systems,engineering');
    add_prod('canyonridge', 'Canyonridge Feed line seal series 3', 'Fluid Systems', 'Fluid Systems', 422.72, 300.36, 1.45, 'asterion,fluid-systems,engineering');
    add_prod('velocityworks', 'Velocityworks Pump Outlet Fitting', 'Fuel Delivery', 'Fuel Delivery', 9.91, 6.84, 1.5, 'asterion,fuel-delivery,engineering');
    add_prod('ironkinetic', 'Ironkinetic Inspection Mirror', 'Inspection Equipment', 'Inspection Equipment', 196.2, 122.34, 1.55, 'asterion,inspection-equipment,engineering');
    add_prod('summitpulse', 'Summitpulse Fuel line coupling series 4', 'Fuel Delivery', 'Fuel Delivery', 105.01, 51.55, 1.6, 'asterion,fuel-delivery,engineering');
    add_prod('ironkinetic', 'Ironkinetic Mounting sleeve series 4', 'Pump Mounting', 'Pump Mounting', 220.98, 161.5, 1.65, 'asterion,pump-mounting,engineering');
    add_prod('nordcrest', 'Nordcrest Sensor harness series 4', 'Instrumentation', 'Instrumentation', 91.01, 38.35, 1.7, 'asterion,instrumentation,engineering');
    add_prod('nordcrest', 'Nordcrest Bench adapter series 4', 'Inspection Equipment', 'Inspection Equipment', 90.46, 41.14, 1.75, 'asterion,inspection-equipment,engineering');
    add_prod('trailforge', 'Trailforge Fuel Pressure Transducer', 'Instrumentation', 'Instrumentation', 191.99, 118.23, 1.8, 'asterion,instrumentation,engineering');
    add_prod('hydrawave', 'Hydrawave Feed line seal series 4', 'Fluid Systems', 'Fluid Systems', 26.27, 14.71, 1.85, 'asterion,fluid-systems,engineering');
    add_prod('asterion-works', 'Asterion Works Alignment pin series 4', 'Workshop Tooling', 'Workshop Tooling', 340.92, 181.34, 1.9, 'asterion,workshop-tooling,engineering');
    add_prod('hydrawave', 'Hydrawave Probe clamp series 4', 'Thermal Instrumentation', 'Thermal Instrumentation', 72.97, 42.48, 1.95, 'asterion,thermal-instrumentation,engineering');
    add_prod('aerostride', 'Aerostride Fuel line coupling series 5', 'Fuel Delivery', 'Fuel Delivery', 132.1, 59.67, 2.0, 'asterion,fuel-delivery,engineering');
    add_prod('velocityworks', 'Velocityworks Mounting sleeve series 5', 'Pump Mounting', 'Pump Mounting', 250.78, 120.94, 2.05, 'asterion,pump-mounting,engineering');
    add_prod('velocityworks', 'Velocityworks Sensor harness series 5', 'Instrumentation', 'Instrumentation', 72.37, 41.05, 2.1, 'asterion,instrumentation,engineering');
    add_prod('velocityworks', 'Velocityworks Bench adapter series 5', 'Inspection Equipment', 'Inspection Equipment', 43.4, 29.31, 2.15, 'asterion,inspection-equipment,engineering');
    add_prod('trailforge', 'Trailforge Connector housing series 5', 'Electrical Systems', 'Electrical Systems', 56.02, 23.88, 2.2, 'asterion,electrical-systems,engineering');
    add_prod('velocityworks', 'Velocityworks Feed line seal series 5', 'Fluid Systems', 'Fluid Systems', 211.05, 136.29, 2.25, 'asterion,fluid-systems,engineering');
    add_prod('hydrawave', 'Hydrawave Alignment pin series 5', 'Workshop Tooling', 'Workshop Tooling', 88.58, 40.56, 2.3, 'asterion,workshop-tooling,engineering');
    add_prod('aerostride', 'Aerostride Probe clamp series 5', 'Thermal Instrumentation', 'Thermal Instrumentation', 138.47, 71.6, 2.35, 'asterion,thermal-instrumentation,engineering');
    add_prod('velocityworks', 'Velocityworks Pump Mount Spacer', 'Pump Mounting', 'Pump Mounting', 138.0, 68.13, 2.4, 'asterion,pump-mounting,engineering');
    add_prod('ironkinetic', 'Ironkinetic Mounting sleeve series 6', 'Pump Mounting', 'Pump Mounting', 10.44, 7.69, 2.45, 'asterion,pump-mounting,engineering');
    add_prod('nordcrest', 'Nordcrest Sensor harness series 6', 'Instrumentation', 'Instrumentation', 231.72, 114.51, 2.5, 'asterion,instrumentation,engineering');
    add_prod('ironkinetic', 'Ironkinetic Torque Wrench', 'Inspection Equipment', 'Inspection Equipment', 201.84, 121.58, 2.55, 'asterion,inspection-equipment,engineering');
    add_prod('canyonridge', 'Canyonridge Connector housing series 6', 'Electrical Systems', 'Electrical Systems', 399.11, 188.96, 2.6, 'asterion,electrical-systems,engineering');
    add_prod('velocityworks', 'Velocityworks Feed line seal series 6', 'Fluid Systems', 'Fluid Systems', 33.45, 20.38, 2.65, 'asterion,fluid-systems,engineering');
    add_prod('asterion-works', 'Asterion Works Alignment pin series 6', 'Workshop Tooling', 'Workshop Tooling', 154.45, 82.43, 2.7, 'asterion,workshop-tooling,engineering');
    add_prod('hydrawave', 'Hydrawave Probe clamp series 6', 'Thermal Instrumentation', 'Thermal Instrumentation', 266.82, 121.55, 2.75, 'asterion,thermal-instrumentation,engineering');
    add_prod('summitpulse', 'Summitpulse Fuel line coupling series 7', 'Fuel Delivery', 'Fuel Delivery', 220.43, 139.74, 2.8, 'asterion,fuel-delivery,engineering');
    add_prod('trailforge', 'Trailforge Mounting sleeve series 7', 'Pump Mounting', 'Pump Mounting', 111.19, 54.52, 2.85, 'asterion,pump-mounting,engineering');
    add_prod('velocityworks', 'Velocityworks Sensor harness series 7', 'Instrumentation', 'Instrumentation', 264.93, 143.86, 2.9, 'asterion,instrumentation,engineering');
    add_prod('canyonridge', 'Canyonridge Bench adapter series 7', 'Inspection Equipment', 'Inspection Equipment', 55.33, 29.74, 2.95, 'asterion,inspection-equipment,engineering');
    add_prod('summitpulse', 'Summitpulse Connector housing series 7', 'Electrical Systems', 'Electrical Systems', 106.98, 63.98, 3.0, 'asterion,electrical-systems,engineering');
    add_prod('aerostride', 'Aerostride Feed line seal series 7', 'Fluid Systems', 'Fluid Systems', 177.64, 129.08, 3.05, 'asterion,fluid-systems,engineering');
    add_prod('aerostride', 'Aerostride Alignment pin series 7', 'Workshop Tooling', 'Workshop Tooling', 112.89, 78.66, 3.1, 'asterion,workshop-tooling,engineering');
    add_prod('ironkinetic', 'Ironkinetic Probe clamp series 7', 'Thermal Instrumentation', 'Thermal Instrumentation', 204.04, 130.52, 3.15, 'asterion,thermal-instrumentation,engineering');
    add_prod('trailforge', 'Trailforge Fuel line coupling series 8', 'Fuel Delivery', 'Fuel Delivery', 228.53, 110.01, 3.2, 'asterion,fuel-delivery,engineering');
    add_prod('velocityworks', 'Velocityworks Mounting sleeve series 8', 'Pump Mounting', 'Pump Mounting', 138.82, 105.14, 3.25, 'asterion,pump-mounting,engineering');
    add_prod('summitpulse', 'Summitpulse Sensor harness series 8', 'Instrumentation', 'Instrumentation', 365.1, 194.49, 3.3, 'asterion,instrumentation,engineering');
    add_prod('trailforge', 'Trailforge Bench adapter series 8', 'Inspection Equipment', 'Inspection Equipment', 290.58, 179.13, 3.35, 'asterion,inspection-equipment,engineering');
    add_prod('hydrawave', 'Hydrawave Connector housing series 8', 'Electrical Systems', 'Electrical Systems', 442.95, 346.2, 3.4, 'asterion,electrical-systems,engineering');
    add_prod('canyonridge', 'Canyonridge Feed line seal series 8', 'Fluid Systems', 'Fluid Systems', 52.96, 27.03, 3.45, 'asterion,fluid-systems,engineering');
    add_prod('canyonridge', 'Canyonridge Alignment pin series 8', 'Workshop Tooling', 'Workshop Tooling', 343.2, 229.5, 3.5, 'asterion,workshop-tooling,engineering');
    add_prod('asterion-works', 'Asterion Works Probe clamp series 8', 'Thermal Instrumentation', 'Thermal Instrumentation', 182.06, 95.54, 3.55, 'asterion,thermal-instrumentation,engineering');
    add_prod('hydrawave', 'Hydrawave Fuel line coupling series 9', 'Fuel Delivery', 'Fuel Delivery', 535.63, 345.56, 3.6, 'asterion,fuel-delivery,engineering');
    add_prod('velocityworks', 'Velocityworks Mounting sleeve series 9', 'Pump Mounting', 'Pump Mounting', 383.04, 248.39, 3.65, 'asterion,pump-mounting,engineering');
    add_prod('aerostride', 'Aerostride Sensor harness series 9', 'Instrumentation', 'Instrumentation', 226.7, 117.66, 3.7, 'asterion,instrumentation,engineering');
    add_prod('velocityworks', 'Velocityworks Bench adapter series 9', 'Inspection Equipment', 'Inspection Equipment', 350.94, 190.03, 3.75, 'asterion,inspection-equipment,engineering');
    add_prod('summitpulse', 'Summitpulse Connector housing series 9', 'Electrical Systems', 'Electrical Systems', 487.87, 345.77, 3.8, 'asterion,electrical-systems,engineering');
    add_prod('ironkinetic', 'Ironkinetic Feed line seal series 9', 'Fluid Systems', 'Fluid Systems', 90.22, 50.03, 3.85, 'asterion,fluid-systems,engineering');
    add_prod('velocityworks', 'Velocityworks Alignment pin series 9', 'Workshop Tooling', 'Workshop Tooling', 374.02, 186.79, 3.9, 'asterion,workshop-tooling,engineering');
    add_prod('asterion-works', 'Asterion Works Probe clamp series 9', 'Thermal Instrumentation', 'Thermal Instrumentation', 566.28, 320.13, 3.95, 'asterion,thermal-instrumentation,engineering');
    add_prod('hydrawave', 'Hydrawave Fuel line coupling series 10', 'Fuel Delivery', 'Fuel Delivery', 75.84, 36.85, 4.0, 'asterion,fuel-delivery,engineering');
    add_prod('canyonridge', 'Canyonridge Mounting sleeve series 10', 'Pump Mounting', 'Pump Mounting', 89.61, 62.5, 4.05, 'asterion,pump-mounting,engineering');
    add_prod('summitpulse', 'Summitpulse Sensor harness series 10', 'Instrumentation', 'Instrumentation', 31.88, 18.47, 4.1, 'asterion,instrumentation,engineering');
    add_prod('trailforge', 'Trailforge Bench adapter series 10', 'Inspection Equipment', 'Inspection Equipment', 126.17, 67.03, 4.15, 'asterion,inspection-equipment,engineering');
    add_prod('aerostride', 'Aerostride Connector housing series 10', 'Electrical Systems', 'Electrical Systems', 90.25, 55.24, 4.2, 'asterion,electrical-systems,engineering');
    add_prod('hydrawave', 'Hydrawave Feed line seal series 10', 'Fluid Systems', 'Fluid Systems', 80.48, 38.29, 4.25, 'asterion,fluid-systems,engineering');
    add_prod('ironkinetic', 'Ironkinetic Alignment pin series 10', 'Workshop Tooling', 'Workshop Tooling', 69.22, 30.55, 4.3, 'asterion,workshop-tooling,engineering');
    add_prod('velocityworks', 'Velocityworks Probe clamp series 10', 'Thermal Instrumentation', 'Thermal Instrumentation', 170.35, 108.46, 0.35, 'asterion,thermal-instrumentation,engineering');
    add_prod('aerostride', 'Aerostride Fuel line coupling series 11', 'Fuel Delivery', 'Fuel Delivery', 413.9, 212.18, 0.4, 'asterion,fuel-delivery,engineering');
    add_prod('asterion-works', 'Asterion Works Mounting sleeve series 11', 'Pump Mounting', 'Pump Mounting', 177.94, 116.25, 0.45, 'asterion,pump-mounting,engineering');
    add_prod('ironkinetic', 'Ironkinetic Sensor harness series 11', 'Instrumentation', 'Instrumentation', 56.63, 32.81, 0.5, 'asterion,instrumentation,engineering');
    add_prod('canyonridge', 'Canyonridge Bench adapter series 11', 'Inspection Equipment', 'Inspection Equipment', 305.85, 215.34, 0.55, 'asterion,inspection-equipment,engineering');
    add_prod('trailforge', 'Trailforge Connector housing series 11', 'Electrical Systems', 'Electrical Systems', 339.88, 197.08, 0.6, 'asterion,electrical-systems,engineering');
    add_prod('velocityworks', 'Velocityworks Feed line seal series 11', 'Fluid Systems', 'Fluid Systems', 86.04, 69.81, 0.65, 'asterion,fluid-systems,engineering');
    add_prod('summitpulse', 'Summitpulse Alignment pin series 11', 'Workshop Tooling', 'Workshop Tooling', 86.3, 53.17, 0.7, 'asterion,workshop-tooling,engineering');
    add_prod('trailforge', 'Trailforge Fuel Flow Sensor', 'Instrumentation', 'Instrumentation', 15.17, 8.53, 0.75, 'asterion,instrumentation,engineering');

    FOR i IN 1..v_prods.COUNT LOOP
        BEGIN
            SELECT brand_id INTO v_brand_id
            FROM brands
            WHERE brand_slug = v_prods(i).bslug;

            v_idx := v_idx + 1;
            v_sku := 'SKU-' || TO_CHAR(100000+i);

            INSERT INTO products (brand_id, sku, product_name, category, subcategory,
                                  unit_price, unit_cost, weight_kg, tags, launch_date)
            VALUES (v_brand_id, v_sku, v_prods(i).pname, v_prods(i).cat, v_prods(i).subcat,
                    v_prods(i).price, v_prods(i).cost, v_prods(i).wt, v_prods(i).tags,
                    SYSDATE - DBMS_RANDOM.VALUE(30, 730));
        EXCEPTION
            WHEN DUP_VAL_ON_INDEX THEN NULL;  -- skip dupes
        END;
    END LOOP;

    COMMIT;
    DBMS_OUTPUT.PUT_LINE('Asterion components loaded: ' || v_idx);
END;
/

-- ============================================================
-- GENERATE INVENTORY (each Asterion component available at 5-15 random sites)
-- ============================================================
PROMPT Generating inventory...

DECLARE
    v_count       NUMBER := 0;
    v_num_centers NUMBER;
BEGIN
    FOR p IN (SELECT product_id FROM products) LOOP
        v_num_centers := FLOOR(DBMS_RANDOM.VALUE(5, 16));
        FOR c IN (
            SELECT center_id FROM (
                SELECT center_id FROM fulfillment_centers
                ORDER BY DBMS_RANDOM.VALUE
            ) WHERE ROWNUM <= v_num_centers
        ) LOOP
            BEGIN
                INSERT INTO inventory (product_id, center_id, quantity_on_hand,
                                       quantity_reserved, reorder_point, reorder_qty,
                                       last_restock_date)
                VALUES (p.product_id, c.center_id,
                        FLOOR(DBMS_RANDOM.VALUE(10, 500)),
                        FLOOR(DBMS_RANDOM.VALUE(0, 30)),
                        FLOOR(DBMS_RANDOM.VALUE(20, 100)),
                        FLOOR(DBMS_RANDOM.VALUE(100, 500)),
                        SYSDATE - DBMS_RANDOM.VALUE(1, 30));
                v_count := v_count + 1;
            EXCEPTION
                WHEN DUP_VAL_ON_INDEX THEN NULL;
            END;
        END LOOP;
    END LOOP;
    COMMIT;
    DBMS_OUTPUT.PUT_LINE('Inventory records loaded: ' || v_count);
END;
/
