import { Client } from "pg";
import { env } from "cloudflare:workers";
import type { Query } from "./sales-tools";

function makeClient() {
  const client = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  client.on("error", (e) => console.error("pg client error", e.message));
  return client;
}

// Purana helper: ab company set nahi karta. RLS ke baad ye koi row nahi dega.
// Tools ko forTenant par le jana hai.
export const query: Query = async (sql, params = []) => {
  const client = makeClient();
  await client.connect();
  try {
    const res = await client.query(sql, params);
    return { rows: res.rows };
  } finally {
    await client.end();
  }
};

// Ek tool call = ek connection = ek transaction = ek company.
export async function forTenant<T>(
  ctx: { orgId: string },
  fn: (q: Query) => Promise<T>,
): Promise<T> {
  if (!ctx.orgId) throw new Error("Company missing");
  const client = makeClient();
  await client.connect();
  try {
    await client.query("BEGIN");
    // true = sirf is transaction tak. Pooled connection par company nahi bachti.
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [ctx.orgId]);
    const q: Query = async (sql, params = []) => {
      const res = await client.query(sql, params);
      return { rows: res.rows };
    };
    const result = await fn(q);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    try {
      await client.query("ROLLBACK");
    } catch {}
    throw e;
  } finally {
    await client.end();
  }
}