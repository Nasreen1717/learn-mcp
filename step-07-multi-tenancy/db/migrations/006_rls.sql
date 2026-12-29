-- Row-level security: database khud har company ki rows alag rakhta hai.
-- USING = kaunsi rows dikhein. WITH CHECK = kaunsi rows likhi ja sakein.
-- Company set na ho to current_setting NULL/khali hota hai, is liye kuch nahi dikhta.

-- flat_sales mein company column nahi tha, ab add karo (purani rows 'demo' ki)
ALTER TABLE staging.flat_sales ADD COLUMN org_id text NOT NULL DEFAULT 'demo';
ALTER TABLE staging.flat_sales ALTER COLUMN org_id DROP DEFAULT;
ALTER TABLE staging.flat_sales DROP CONSTRAINT flat_sales_pkey;
ALTER TABLE staging.flat_sales ADD PRIMARY KEY (org_id, line_id);

ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON customers
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON categories
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE products FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON products
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON orders
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON order_items
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

ALTER TABLE staging.flat_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE staging.flat_sales FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON staging.flat_sales
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

-- Beech wali staging tables: koi policy nahi, yani sab band
ALTER TABLE staging.sales_1nf ENABLE ROW LEVEL SECURITY;
ALTER TABLE staging.sales_1nf FORCE ROW LEVEL SECURITY;
ALTER TABLE staging.orders_2nf ENABLE ROW LEVEL SECURITY;
ALTER TABLE staging.orders_2nf FORCE ROW LEVEL SECURITY;
ALTER TABLE staging.products_2nf ENABLE ROW LEVEL SECURITY;
ALTER TABLE staging.products_2nf FORCE ROW LEVEL SECURITY;
ALTER TABLE staging.order_items_2nf ENABLE ROW LEVEL SECURITY;
ALTER TABLE staging.order_items_2nf FORCE ROW LEVEL SECURITY;

-- 005 ne "ALL TABLES" diya tha, is mein migration register bhi aa gaya tha
REVOKE ALL ON schema_migrations FROM app_connector;

-- TRUNCATE par RLS lagti hi nahi, is liye dono roles se haq wapas
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public, staging
  FROM app_connector, CURRENT_USER;
