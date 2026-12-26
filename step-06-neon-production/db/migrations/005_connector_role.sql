-- Worker ke liye least-privilege role. Password migration mein nahi, alag se set hoga.
CREATE ROLE app_connector LOGIN NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;

GRANT USAGE ON SCHEMA public TO app_connector;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_connector;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_connector;

-- compare_designs tool staging table padhta hai
GRANT USAGE ON SCHEMA staging TO app_connector;
GRANT SELECT ON staging.flat_sales TO app_connector;

-- Schema badalne aur TRUNCATE ka haq bilkul nahi diya.