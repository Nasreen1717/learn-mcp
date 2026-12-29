// Query check: RLS band (owner role), to sirf WHERE org_id hi data bachata hai.
import { describe, expect, it } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";
import { forTenant, query } from "../src/db";
import { registerSalesTools } from "../src/sales-tools";
import { registerOrderTools } from "../src/order-tools";

const INTRUDER = "matrix-intruder"; // is company ka koi data nahi

// Nakli server: tool handlers pakar leta hai.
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

describe("query check: har query ka apna org_id filter", () => {
  const tools = toolsFor(INTRUDER);

  it("yeh role RLS bypass karta hai (warna check bekaar hai)", async () => {
    const { rows } = await query(
      "SELECT rolbypassrls OR rolsuper AS bypass FROM pg_roles WHERE rolname = current_user",
    );
    expect(rows[0].bypass).toBe(true);
  }, 30_000);

  it("list_orders", async () => {
    const res = await tools.list_orders!({});
    expect(res.structuredContent?.orders).toEqual([]);
  }, 60_000);

  it("get_sales_summary", async () => {
    for (const groupBy of ["month", "product", "customer"]) {
      const res = await tools.get_sales_summary!({ groupBy });
      expect(res.structuredContent?.rows, groupBy).toEqual([]);
    }
  }, 120_000);

  it("answer_business_question", async () => {
    const questions = [
      "monthly_revenue", "orders_per_month", "top_products_by_revenue",
      "top_products_by_units", "best_customers", "revenue_by_category",
      "revenue_by_city", "repeat_customers", "lowest_selling_products",
    ];
    for (const question of questions) {
      const res = await tools.answer_business_question!({ question });
      expect(res.structuredContent?.rows, question).toEqual([]);
    }
    const avg = await tools.answer_business_question!({ question: "average_order_value" });
    expect(avg.structuredContent?.rows[0].orders).toBe(0);
  }, 120_000);

  it("compare_designs", async () => {
    for (const question of ["revenue_by_category", "revenue_by_product"]) {
      const res = await tools.compare_designs!({ question });
      expect(res.structuredContent?.flat, question).toEqual([]);
      expect(res.structuredContent?.normalized, question).toEqual([]);
    }
  }, 120_000);

  it("create_order doosre ka customer nahi dhoondta", async () => {
    const res = await tools.create_order!({
      customer: "Ali Raza",
      items: [{ product: "Desk Lamp", quantity: 1 }],
    });
    expect(res.isError).toBe(true);
  }, 60_000);
});