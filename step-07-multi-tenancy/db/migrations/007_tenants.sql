-- Step 07: har company ka database route.
-- Shared-tier companies share the main database (HYPERDRIVE); an enterprise
-- company has its own Neon database and its own Hyperdrive binding.
-- Ye table shared database mein hai, kyunke router ko har company ka tier
-- wahan se pata chalta hai.

CREATE TABLE tenants (
  org_id text PRIMARY KEY,
  tier text NOT NULL CHECK (tier IN ('shared', 'enterprise')),
  database_binding text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON tenants
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

-- Worker (app_connector) sirf apna route parh sakta hai. Route badalna sirf owner ka kaam hai.
REVOKE ALL ON tenants FROM app_connector;
GRANT SELECT ON tenants TO app_connector;

-- TRUNCATE par RLS lagti hi nahi, is liye owner se bhi ye haq wapas.
REVOKE TRUNCATE ON tenants FROM app_connector, CURRENT_USER;
