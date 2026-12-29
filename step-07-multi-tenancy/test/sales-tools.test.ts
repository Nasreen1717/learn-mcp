// Asli Neon dev branch par tests (mock nahi). Sirf read karte hain.
import { describe, expect, it } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";
import { forTenant } from "../src/db";
import { registerSalesTools, type Query } from "../src/sales-tools";

type Result = { isError?: boolean; structuredContent?: any };
type Handler = (args: any) => Promise<Result>;

// Nakli server: sirf tool handlers pakar leta hai taake seedha call kar sakein.
function toolsFor(orgId: string) {
  const tools: Record<string, Handler> = {};
  const fake = {
    registerTool: (name: string, _config: unknown, handler: Handler) => {
      tools[name] = handler;
    },
  };
  // Har query apni transaction mein, company set karke (RLS ke liye zaroori).
  const query: Query = (sql, params) => forTenant({ orgId, tier: "shared" }, (q) => q(sql, params));
  registerSalesTools(fake as unknown as McpServer, { orgId, query });
  return tools;
}

const LIST_QUESTIONS = [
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

describe("sales tools", () => {
  it("demo company ko har sawal ka jawab milta hai", async () => {
    const tools = toolsFor("demo");
    for (const question of LIST_QUESTIONS) {
      const res = await tools.answer_business_question({ question });
      expect(res.isError, question).toBeFalsy();
      expect(res.structuredContent.rows.length, question).toBeGreaterThan(0);
    }
  }, 120_000);

  it("doosri company ko demo ka data nazar nahi aata", async () => {
    const tools = toolsFor("some-other-company");
    for (const question of LIST_QUESTIONS) {
      const res = await tools.answer_business_question({ question });
      expect(res.isError, question).toBeFalsy();
      expect(res.structuredContent.rows, question).toEqual([]);
    }
    const avg = await tools.answer_business_question({ question: "average_order_value" });
    expect(avg.structuredContent.rows[0].orders).toBe(0);

    const cmp = await tools.compare_designs({ question: "revenue_by_product" });
    expect(cmp.structuredContent.normalized).toEqual([]);
  }, 120_000);

  it("company ke baghair error aata hai", async () => {
    const res = await toolsFor("").answer_business_question({ question: "monthly_revenue" });
    expect(res.isError).toBe(true);
  });

  it("describe_schema paanch tables deta hai", async () => {
    const res = await toolsFor("demo").describe_schema({});
    expect(res.structuredContent.tables).toHaveLength(5);
  }, 60_000);

  it("compare_designs flat table ki anomalies dikhata hai", async () => {
    const res = await toolsFor("demo").compare_designs({ question: "revenue_by_category" });
    expect(res.structuredContent.anomalies.multi_value_cells).toBeGreaterThan(0);
    expect(res.structuredContent.anomalies.redundant_customer_copies).toBeGreaterThan(0);
  }, 90_000);
});