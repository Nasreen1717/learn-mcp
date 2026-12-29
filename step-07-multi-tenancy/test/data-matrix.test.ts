// Data matrix: ek "ghuspaithi" company ban kar har table aur har sales tool try karte hain.
// Asli Neon dev branch, app_connector role. Har likhne ki koshish ROLLBACK hoti hai.
import { describe, expect, it } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";
import { forTenant, query } from "../src/db";
import { registerSalesTools } from "../src/sales-tools";
import { registerOrderTools } from "../src/order-tools";

const OWNER = "demo"; // jis ka data hai
const INTRUDER = "matrix-intruder"; // jis ko kuch nahi dikhna chahiye

const PUBLIC_TABLES = ["customers", "categories", "products", "orders", "order_items"];
const TABLES = [...PUBLIC_TABLES, "staging.flat_sales", "tenants", "company_settings"];

class Rollback extends Error {}

// Query chalao, rows ki ginti lo, phir hamesha ROLLBACK.
async function probe(orgId: string, sql: string, params: unknown[] = []) {
  let count = 0;
  try {
    await forTenant({ orgId, tier: "shared" }, async (q) => {
      count = (await q(sql, params)).rows.length;
      throw new Rollback();
    });
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
  return count;
}

// Nakli server: tool handlers pakar leta hai. Wiring index.ts jaisi hai.
function toolsFor(orgId: string) {
  const tools: Record<string, (args: any) => Promise<any>> = {};
  const server = {
    registerTool: (name: string, _config: unknown, handler: (args: any) => Promise<any>) => {
      tools[name] = handler;
    },
  } as unknown as McpServer;
  registerSalesTools(server, {
    orgId,
    query: (sql, params) => forTenant({ orgId, tier: "shared" }, (q) => q(sql, params)),
  });
  registerOrderTools(server, { orgId, tier: "shared" });
  return tools;
}

const QUESTIONS = [
  "monthly_revenue",
  "orders_per_month",
  "top_products_by_revenue",
  "top_products_by_units",
  "best_customers",
  "revenue_by_category",
  "revenue_by_city",
  "repeat_customers",
  "lowest_selling_products",
];
const COMPARE = ["revenue_by_category", "revenue_by_product"];
const GROUPS = ["month", "product", "customer"];

describe("role aur schema", () => {
  it("test app_connector se chal raha hai, jo RLS bypass nahi kar sakta", async () => {
    const { rows } = await query(
      "SELECT rolname, rolbypassrls, rolsuper FROM pg_roles WHERE rolname = current_user",
    );
    expect(rows[0]).toEqual({ rolname: "app_connector", rolbypassrls: false, rolsuper: false });
  }, 30_000);

  it("jo bhi table parh sakte hain us par forced RLS hai", async () => {
    // Database se list lete hain, taake naya table ya view bhi pakra jaye.
    const { rows } = await query(
      `SELECT CASE n.nspname WHEN 'public' THEN c.relname ELSE n.nspname || '.' || c.relname END AS name,
              c.relrowsecurity AS enabled, c.relforcerowsecurity AS forced
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname IN ('public', 'staging') AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
         AND has_table_privilege(c.oid, 'SELECT')`,
    );
    expect(rows.map((r) => r.name).sort()).toEqual([...TABLES].sort());
    for (const r of rows) expect([r.name, r.enabled, r.forced]).toEqual([r.name, true, true]);
  }, 30_000);

  it("na connector na owner TRUNCATE kar sakta hai", async () => {
    const { rows } = await query(
      `SELECT c.oid::regclass::text AS name
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname IN ('public', 'staging') AND c.relkind IN ('r', 'p')
         AND (has_table_privilege(c.oid, 'TRUNCATE')
              OR has_table_privilege(c.relowner, c.oid, 'TRUNCATE'))`,
    );
    expect(rows).toEqual([]);
  }, 30_000);

  it("koi SECURITY DEFINER function nahi", async () => {
    const { rows } = await query(
      `SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname IN ('public', 'staging') AND p.prosecdef
         AND has_function_privilege(p.oid, 'EXECUTE')`,
    );
    expect(rows).toEqual([]);
  }, 30_000);
});

describe("tables: parhna", () => {
  for (const t of TABLES) {
    it(`${t}: apna dikhe, doosre ka nahi`, async () => {
      // Pehle saboot ke data maujood hai, warna test khali pass ho jata.
      expect(await probe(OWNER, `SELECT 1 FROM ${t}`)).toBeGreaterThan(0);
      expect(await probe(OWNER, `SELECT 1 FROM ${t} WHERE org_id <> $1`, [OWNER])).toBe(0);
      expect(await probe(INTRUDER, `SELECT 1 FROM ${t}`)).toBe(0);
      // Company set kiye baghair bhi kuch nahi.
      expect((await query(`SELECT 1 FROM ${t}`)).rows).toEqual([]);
    }, 60_000);
  }
});

describe("tables: likhna", () => {
  const inserts: Record<string, string> = {
    customers: "(org_id, customer_id, name, email, city) VALUES ($1, 999999, 'x', 'x@matrix.test', 'x')",
    categories: "(org_id, category_id, name) VALUES ($1, 999999, 'matrix')",
    products: "(org_id, product_id, category_id, name, list_price) VALUES ($1, 999999, 1, 'matrix', 1)",
    orders: "(org_id, order_id, customer_id, order_date) VALUES ($1, 999999, 1, '2026-01-01')",
    order_items: "(org_id, order_id, product_id, unit_price, quantity) VALUES ($1, 1, 999999, 1, 1)",
  };

  for (const t of PUBLIC_TABLES) {
    it(`${t}: doosri company ke liye INSERT, UPDATE, DELETE band`, async () => {
      await expect(probe(INTRUDER, `INSERT INTO ${t} ${inserts[t]}`, [OWNER])).rejects.toThrow(
        /row-level security/,
      );
      expect(await probe(INTRUDER, `UPDATE ${t} SET org_id = org_id RETURNING 1`)).toBe(0);
      expect(await probe(INTRUDER, `DELETE FROM ${t} RETURNING 1`)).toBe(0);
    }, 60_000);
  }

  it("staging.flat_sales: connector likh hi nahi sakta", async () => {
    await expect(probe(INTRUDER, "DELETE FROM staging.flat_sales")).rejects.toThrow(/permission denied/);
  }, 30_000);
});

describe("tools", () => {
  it("owner ko har tool se data milta hai", async () => {
    const tools = toolsFor(OWNER);
    for (const question of QUESTIONS) {
      const res = await tools.answer_business_question!({ question });
      if (res.isError) throw new Error(question + " => " + JSON.stringify(res.content));
      expect(res.structuredContent?.rows.length, question).toBeGreaterThan(0);
    }
    for (const groupBy of GROUPS) {
      const res = await tools.get_sales_summary!({ groupBy });
      expect(res.structuredContent?.rows.length, groupBy).toBeGreaterThan(0);
    }
    for (const question of COMPARE) {
      const res = await tools.compare_designs!({ question });
      expect(res.structuredContent?.flat.length, question).toBeGreaterThan(0);
      expect(res.structuredContent?.normalized.length, question).toBeGreaterThan(0);
    }
    const list = await tools.list_orders!({});
    expect(list.structuredContent?.orders.length).toBeGreaterThan(0);
  }, 120_000);

  it("ghuspaithi ko har tool se kuch nahi milta", async () => {
    const tools = toolsFor(INTRUDER);
    for (const question of QUESTIONS) {
      const res = await tools.answer_business_question!({ question });
      expect(res.structuredContent?.rows, question).toEqual([]);
    }
    const avg = await tools.answer_business_question!({ question: "average_order_value" });
    expect(avg.structuredContent?.rows[0].orders).toBe(0);
    for (const groupBy of GROUPS) {
      const res = await tools.get_sales_summary!({ groupBy });
      expect(res.structuredContent?.rows, groupBy).toEqual([]);
    }
    for (const question of COMPARE) {
      const res = await tools.compare_designs!({ question });
      expect(res.structuredContent?.flat, question).toEqual([]);
      expect(res.structuredContent?.normalized, question).toEqual([]);
      expect(Object.values(res.structuredContent.anomalies), question).toEqual([0, 0, 0]);
    }
    // Owner ka cursor chura kar bhi kuch nahi.
    const first = await toolsFor(OWNER).list_orders!({ limit: 1 });
    const stolen = await tools.list_orders!({ cursor: first.structuredContent.nextCursor });
    expect(stolen.structuredContent?.orders).toEqual([]);
  }, 120_000);

  it("doosre ka customer aur na-maujood customer: ek jaisa jawab", async () => {
    const tools = toolsFor(INTRUDER);
    const items = [{ product: "Desk Lamp", quantity: 1 }];
    const other = await tools.create_order!({ customer: "Ali Raza", items });
    const missing = await tools.create_order!({ customer: "No Such Person", items });
    expect(other.isError).toBe(true);
    expect(other.content).toEqual(missing.content);
  }, 60_000);
});
