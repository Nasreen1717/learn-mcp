import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

// Default: sirf shared database (DATABASE_URL).
// --all: shared + enterprise (ENTERPRISE_DATABASE_URL), dono par wahi numbered migrations.
const args = process.argv.slice(2);
const envNames = args.includes("--all") ? ["DATABASE_URL", "ENTERPRISE_DATABASE_URL"] : [args[0] ?? "DATABASE_URL"];
const dir = new URL("./migrations/", import.meta.url);
const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

for (const envName of envNames) {
  const url = process.env[envName];
  if (!url) throw new Error(`${envName} .dev.vars mein nahi mili`);

  console.log(`${envName}:`);
  const client = new pg.Client({ connectionString: url });
  client.on("error", (e) => console.error("DB error:", e.message));

  await client.connect();
  try {
    // Register: kaunsi migration chal chuki hai
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
    );
    const { rows } = await client.query("SELECT name FROM schema_migrations");
    const done = new Set(rows.map((r) => r.name));

    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(new URL(file, dir), "utf8");
      // Transaction: ya poori file chale, ya kuch bhi nahi
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      }
      console.log("  Chali:", file);
    }
    console.log("  Migrations up to date");
  } finally {
    await client.end();
  }
}
