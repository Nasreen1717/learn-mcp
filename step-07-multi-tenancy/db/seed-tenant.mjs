import pg from "pg";

// Save one company's route in a tenant database (run as the owner role).
// Usage: node --env-file=.dev.vars db/seed-tenant.mjs <org-id> <shared|enterprise> <binding> [env-var]
const [orgId, tier, binding, envName = "DATABASE_URL"] = process.argv.slice(2);
if (!orgId || !tier || !binding || !["shared", "enterprise"].includes(tier)) {
  console.error("Usage: node --env-file=.dev.vars db/seed-tenant.mjs <org-id> <shared|enterprise> <binding> [env-var]");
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
    `INSERT INTO tenants (org_id, tier, database_binding)
     VALUES ($1, $2, $3)
     ON CONFLICT (org_id) DO UPDATE SET tier = EXCLUDED.tier, database_binding = EXCLUDED.database_binding`,
    [orgId, tier, binding],
  );
  await client.query("COMMIT");
  console.log(`Tenant route saved: ${orgId} -> ${tier} (${binding})`);
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  await client.end();
}
