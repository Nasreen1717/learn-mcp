CREATE TABLE customers (
  org_id      text NOT NULL,
  customer_id int  NOT NULL,
  name        text NOT NULL,
  email       text NOT NULL,
  city        text NOT NULL,
  PRIMARY KEY (org_id, customer_id),
  UNIQUE (org_id, email)
);

CREATE TABLE categories (
  org_id      text NOT NULL,
  category_id int  NOT NULL,
  name        text NOT NULL,
  PRIMARY KEY (org_id, category_id),
  UNIQUE (org_id, name)
);

CREATE TABLE products (
  org_id      text NOT NULL,
  product_id  int  NOT NULL,
  category_id int  NOT NULL,
  name        text NOT NULL,
  list_price  numeric(10,2) NOT NULL CHECK (list_price >= 0),
  PRIMARY KEY (org_id, product_id),
  UNIQUE (org_id, name),
  FOREIGN KEY (org_id, category_id) REFERENCES categories
);

CREATE TABLE orders (
  org_id      text NOT NULL,
  order_id    int  NOT NULL,
  customer_id int  NOT NULL,
  order_date  date NOT NULL,
  PRIMARY KEY (org_id, order_id),
  FOREIGN KEY (org_id, customer_id) REFERENCES customers
);

CREATE TABLE order_items (
  org_id     text NOT NULL,
  order_id   int  NOT NULL,
  product_id int  NOT NULL,
  unit_price numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  quantity   int NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (org_id, order_id, product_id),
  FOREIGN KEY (org_id, order_id)   REFERENCES orders,
  FOREIGN KEY (org_id, product_id) REFERENCES products
);

INSERT INTO customers
SELECT 'demo', row_number() OVER (ORDER BY customer_email),
       customer_name, customer_email, customer_city
FROM (SELECT DISTINCT customer_name, customer_email, customer_city
      FROM staging.orders_2nf) c;

INSERT INTO categories
SELECT 'demo', row_number() OVER (ORDER BY category_name), category_name
FROM (SELECT DISTINCT category_name FROM staging.products_2nf) c;

INSERT INTO products
SELECT 'demo', row_number() OVER (ORDER BY p.product_name),
       c.category_id, p.product_name, p.list_price
FROM staging.products_2nf p
JOIN categories c ON c.org_id = 'demo' AND c.name = p.category_name;

INSERT INTO orders
SELECT 'demo', o.order_id, c.customer_id, o.order_date
FROM staging.orders_2nf o
JOIN customers c ON c.org_id = 'demo' AND c.email = o.customer_email;

INSERT INTO order_items
SELECT 'demo', i.order_id, p.product_id, i.unit_price, i.quantity
FROM staging.order_items_2nf i
JOIN products p ON p.org_id = 'demo' AND p.name = i.product_name;