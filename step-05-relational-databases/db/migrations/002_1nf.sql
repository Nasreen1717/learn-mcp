CREATE TABLE staging.sales_1nf (
  order_id       int NOT NULL,
  order_date     date NOT NULL,
  customer_name  text NOT NULL,
  customer_email text NOT NULL,
  customer_city  text NOT NULL,
  product_name   text NOT NULL,
  category_name  text NOT NULL,
  unit_price     numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  quantity       int NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (order_id, product_name)
);

WITH
split AS (  -- "A, B" ko do rows banao
  SELECT f.order_id, f.order_date, f.customer_name, f.customer_email,
         f.customer_city, trim(s.item) AS product_name, f.quantity
  FROM staging.flat_sales f
  CROSS JOIN LATERAL unnest(string_to_array(f.product_name, ',')) AS s(item)
),
catalog AS (  -- har product ki sahi category aur price
  SELECT DISTINCT product_name, category_name, unit_price
  FROM staging.flat_sales
  WHERE product_name NOT LIKE '%,%'
)
INSERT INTO staging.sales_1nf
SELECT s.order_id, s.order_date, s.customer_name, s.customer_email,
       s.customer_city, s.product_name, c.category_name, c.unit_price,
       sum(s.quantity)  -- ek order mein repeat product jama karo
FROM split s
JOIN catalog c USING (product_name)
GROUP BY s.order_id, s.order_date, s.customer_name, s.customer_email,
         s.customer_city, s.product_name, c.category_name, c.unit_price;