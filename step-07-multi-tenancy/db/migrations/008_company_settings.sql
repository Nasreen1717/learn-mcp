-- Step 07: company settings (currency, fiscal year start, sales threshold).
-- Har row ek company ki hai. RLS forced hai taake doosri company na parh sake
-- aur na likh sake. Company set na ho to kuch nahi dikhta.

CREATE TABLE company_settings (
  org_id text PRIMARY KEY,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  fiscal_year_start_month smallint NOT NULL CHECK (fiscal_year_start_month BETWEEN 1 AND 12),
  sales_threshold numeric(14,2) NOT NULL CHECK (sales_threshold >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_settings FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON company_settings
  USING (org_id = current_setting('app.tenant_id', true))
  WITH CHECK (org_id = current_setting('app.tenant_id', true));

-- Worker ki role sirf apni company ki settings parh aur likh sakti hai.
GRANT SELECT, INSERT, UPDATE, DELETE ON company_settings TO app_connector;

-- TRUNCATE par RLS lagti hi nahi, is liye connector aur owner dono se haq wapas.
REVOKE TRUNCATE ON company_settings FROM app_connector, CURRENT_USER;
