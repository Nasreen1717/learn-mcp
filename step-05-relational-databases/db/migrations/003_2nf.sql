CREATE TABLE staging.orders_2nf (
  order_id       int PRIMARY KEY,
  order_date     date NOT NULL,
  customer_name  text NOT NULL,
  customer_email text NOT NULL,
  customer_city  text NOT NULL
);

CREATE TABLE staging.products_2nf (
  product_name  text PRIMARY KEY,
  category_name text NOT NULL,
  list_price    numeric(10,2) NOT NULL CHECK (list_price >= 0)
);

CREATE TABLE staging.order_items_2nf (
  order_id     int  NOT NULL REFERENCES staging.orders_2nf,
  product_name text NOT NULL REFERENCES staging.products_2nf,
  unit_price   numeric(10,2) NOT NULL CHECK (unit_price >= 0), -- sale ke waqt ki price
  quantity     int NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (order_id, product_name)
);

INSERT INTO staging.orders_2nf
SELECT DISTINCT order_id, order_date, customer_name, customer_email, customer_city
FROM staging.sales_1nf;

INSERT INTO staging.products_2nf
SELECT DISTINCT product_name, category_name, unit_price
FROM staging.sales_1nf;

INSERT INTO staging.order_items_2nf
SELECT order_id, product_name, unit_price, quantity
FROM staging.sales_1nf;