import pg from "pg";

// Ek company ki default settings seed karo (owner role).
// Usage: node --env-file=.dev.vars db/seed-settings.mjs <org-id> [env-var]
const [orgId, envName = "DATABASE_URL"] = process.argv.slice(2);
if (!orgId) {
  console.error("Usage: node --env-file=.dev.vars db/seed-settings.mjs <org-id> [env-var]");
  process.exit(1);
}
const url = process.env[envName];
if (!url) throw new Error(`${envName} .dev.vars mein nahi mili`);

const client = new pg.Client({ connectionString: url });
client.on("error", (e) => console.error("DB error:", e.message));
await client.connect();

try {
  await client.query("BEGIN");
  await client.query("SELECT set_config('app.tenant_id', $1, true)", [orgId]);
  await client.query(
    `INSERT INTO company_settings (org_id, currency, fiscal_year_start_month, sales_threshold)
     VALUES ($1, 'USD', 1, 0)
     ON CONFLICT (org_id) DO NOTHING`,
    [orgId],
  );
  await client.query("COMMIT");
  console.log(`Default settings seeded for ${orgId}`);
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  await client.end();
}
