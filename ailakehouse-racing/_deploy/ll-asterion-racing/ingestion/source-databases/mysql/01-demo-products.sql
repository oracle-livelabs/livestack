CREATE TABLE IF NOT EXISTS demo_products (
  product_id INT PRIMARY KEY,
  product_name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL
);

INSERT INTO demo_products (product_id, product_name, category, unit_price)
VALUES
  (101, 'Velocityworks BRACKET-B', 'Pump Mounting', 12.03),
  (102, 'Trailforge Mounting sleeve series 1', 'Pump Mounting', 257.07),
  (103, 'Velocityworks Fuel Pump Assembly', 'Fuel Delivery', 162.66)
ON DUPLICATE KEY UPDATE
  product_name = VALUES(product_name),
  category = VALUES(category),
  unit_price = VALUES(unit_price);
