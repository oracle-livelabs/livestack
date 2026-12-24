CREATE TABLE IF NOT EXISTS demo_products (
  product_id INTEGER PRIMARY KEY,
  product_name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL
);

INSERT INTO demo_products (product_id, product_name, category, unit_price)
VALUES
  (101, 'Velocityworks BRACKET-B', 'Pump Mounting', 12.03),
  (102, 'Trailforge Mounting sleeve series 1', 'Pump Mounting', 257.07),
  (103, 'Velocityworks Fuel Pump Assembly', 'Fuel Delivery', 162.66)
ON CONFLICT (product_id) DO UPDATE
SET product_name = EXCLUDED.product_name,
    category = EXCLUDED.category,
    unit_price = EXCLUDED.unit_price;
