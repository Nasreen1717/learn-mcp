import pg from "pg";

const orgId = process.argv[2];
const envName = process.argv[3] ?? "DATABASE_URL";
if (!orgId || orgId === "demo") {
  console.error("Usage: node --env-file=.dev.vars db/seed.mjs <org-id> [env-var]");
  process.exit(1);
}

// Pehle parent tables, phir child (foreign keys)
const copies = [
  ["customers", "customer_id, name, email, city"],
  ["categories", "category_id, name"],
  ["products", "product_id, category_id, name, list_price"],
  ["orders", "order_id, customer_id, order_date"],
  ["order_items", "order_id, product_id, unit_price, quantity"],
];
const flatCols =
  "order_id, order_date, customer_name, customer_email, customer_city, " +
  "product_name, category_name, unit_price, quantity";

const url = process.env[envName];
if (!url) throw new Error(`${envName} .dev.vars mein nahi mili`);
const client = new pg.Client({ connectionString: url });
client.on("error", (e) => console.error("DB error:", e.message));
await client.connect();

// true = setting sirf is transaction tak rehti hai
const setTenant = (id) =>
  client.query("SELECT set_config('app.tenant_id', $1, true)", [id]);

try {
  await client.query("BEGIN");

  // 1) demo company ban kar data temporary tables mein parho
  await setTenant("demo");
  for (const [table, cols] of copies) {
    await client.query(
      `CREATE TEMP TABLE tmp_${table} ON COMMIT DROP AS
       SELECT ${cols} FROM ${table} WHERE org_id = 'demo'`,
    );
  }
  await client.query(
    `CREATE TEMP TABLE tmp_flat ON COMMIT DROP AS
     SELECT ${flatCols} FROM staging.flat_sales WHERE org_id = 'demo'`,
  );

  // 2) ab apni company ban kar likho
  await setTenant(orgId);
  for (const [table, cols] of copies) {
    const res = await client.query(
      `INSERT INTO ${table} (org_id, ${cols})
       SELECT $1::text, ${cols} FROM tmp_${table}
       ON CONFLICT DO NOTHING`,
      [orgId],
    );
    console.log(table, res.rowCount);
  }

  // flat_sales: sirf tab jab is company ki koi row na ho (dobara chalana safe)
  const flat = await client.query(
    `INSERT INTO staging.flat_sales (org_id, ${flatCols})
     SELECT $1::text, ${flatCols} FROM tmp_flat
     WHERE NOT EXISTS (SELECT 1 FROM staging.flat_sales WHERE org_id = $1::text)`,
    [orgId],
  );
  console.log("flat_sales", flat.rowCount);

  // Nayi company ki default settings (agar pehle se na hon).
  await client.query(
    `INSERT INTO company_settings (org_id, currency, fiscal_year_start_month, sales_threshold)
     VALUES ($1, 'USD', 1, 0)
     ON CONFLICT (org_id) DO NOTHING`,
    [orgId],
  );

  await client.query("COMMIT");
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  await client.end();
}