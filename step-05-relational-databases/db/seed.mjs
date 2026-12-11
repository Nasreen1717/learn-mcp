import pg from "pg";

const orgId = process.argv[2];
if (!orgId || orgId === "demo") {
  console.error("Usage: node --env-file=.dev.vars db/seed.mjs <org-id>");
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

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
client.on("error", (e) => console.error("DB error:", e.message));
await client.connect();

try {
  await client.query("BEGIN");
  for (const [table, cols] of copies) {
    const res = await client.query(
      `INSERT INTO ${table} (org_id, ${cols})
       SELECT $1::text, ${cols} FROM ${table} WHERE org_id = 'demo'
       ON CONFLICT DO NOTHING`,
      [orgId],
    );
    console.log(table, res.rowCount);
  }
  await client.query("COMMIT");
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  await client.end();
}
