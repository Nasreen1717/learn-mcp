CREATE SCHEMA IF NOT EXISTS staging;

CREATE TABLE staging.flat_sales (
  line_id        serial PRIMARY KEY,
  order_id       int NOT NULL,
  order_date     date NOT NULL,
  customer_name  text NOT NULL,
  customer_email text NOT NULL,
  customer_city  text NOT NULL,
  product_name   text NOT NULL,   -- kuch rows mein "A, B" (1NF toot'ta hai)
  category_name  text NOT NULL,
  unit_price     numeric(10,2) NOT NULL,
  quantity       int NOT NULL
);

WITH
c(i, name, email, city) AS (VALUES
  (0,'Ali Raza','ali@example.com','Karachi'),
  (1,'Sara Khan','sara@example.com','Lahore'),
  (2,'Bilal Ahmed','bilal@example.com','Karachi'),
  (3,'Hina Malik','hina@example.com','Islamabad'),
  (4,'Usman Tariq','usman@example.com','Lahore'),
  (5,'Ayesha Noor','ayesha@example.com','Karachi')),
p(i, name, cat, price) AS (VALUES
  (0,'Desk Lamp','Lighting',2500.00),
  (1,'Notebook','Stationery',350.00),
  (2,'Pen Pack','Stationery',200.00),
  (3,'Office Chair','Furniture',18000.00),
  (4,'Monitor Stand','Furniture',4500.00),
  (5,'USB Hub','Electronics',3200.00),
  (6,'Keyboard','Electronics',6500.00),
  (7,'Mouse','Electronics',2800.00)),
o AS (
  SELECT n AS order_id,
         DATE '2026-01-01' + (n * 3 % 365) AS d,
         n % 6 AS ci
  FROM generate_series(1, 120) n),
l AS (
  SELECT o.*, k AS line_no
  FROM o, generate_series(1, 2) k
  WHERE k = 1 OR o.order_id % 3 = 0)
INSERT INTO staging.flat_sales
  (order_id, order_date, customer_name, customer_email, customer_city,
   product_name, category_name, unit_price, quantity)
SELECT l.order_id, l.d, c.name, c.email, c.city,
       CASE WHEN l.order_id % 10 = 0 AND l.line_no = 1
            THEN p.name || ', ' || p2.name ELSE p.name END,
       p.cat, p.price, 1 + (l.order_id + l.line_no) % 4
FROM l
JOIN c  ON c.i  = l.ci
JOIN p  ON p.i  = (l.order_id * l.line_no) % 8
JOIN p p2 ON p2.i = ((l.order_id * l.line_no) + 1) % 8;