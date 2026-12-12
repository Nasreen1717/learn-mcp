import { Client } from "pg";
import { env } from "cloudflare:workers";
import type { Query } from "./sales-tools";

export const query: Query = async (sql, params = []) => {
  const client = new Client({ connectionString: env.DATABASE_URL });
  client.on("error", (e) => console.error("pg client error", e)); // crash nahi, sirf log
  await client.connect();
  try {
    const res = await client.query(sql, params);
    return { rows: res.rows };
  } finally {
    await client.end();
  }
};