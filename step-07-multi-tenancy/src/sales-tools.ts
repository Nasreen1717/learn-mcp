// Step 05, Task 6: teen read-only tools. Model kabhi SQL nahi likhta, sirf enum chunta hai.
// Har query fixed hai, parameterized hai ($1 = org_id), aur company token se aati hai.
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import { TenantRouteError } from "./tenant";

// Aap ka pg wrapper isi shakal ka hona chahiye: query(sql, params) -> { rows }.
export type Query = (
  sql: string,
  params?: unknown[],
) => Promise<{ rows: Record<string, unknown>[] }>;

type Row = Record<string, unknown>;

function fail(message: string) {
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

function table(rows: Row[]): string {
  if (rows.length === 0) return "No rows.";
  return rows.map((r) => Object.values(r).join(" | ")).join("\n");
}

// Month filter: $n NULL ho to saare mahine, warna 'YYYY-MM' match.
const month = (n: number) => `($${n}::text IS NULL OR to_char(o.order_date, 'YYYY-MM') = $${n})`;

const REVENUE = `round(sum(oi.unit_price * oi.quantity), 2)::float8`;

// Har sawal: kaun se optional inputs lega ("limit" -> $2, phir "month"), aur uska SQL.
const QUESTIONS = {
  monthly_revenue: {
    uses: [] as ("limit" | "month")[],
    sql: `SELECT to_char(o.order_date, 'YYYY-MM') AS month, ${REVENUE} AS revenue
          FROM orders o
          JOIN order_items oi ON oi.org_id = o.org_id AND oi.order_id = o.order_id
          WHERE o.org_id = $1
          GROUP BY 1 ORDER BY 1`,
  },
  orders_per_month: {
    uses: [],
    sql: `SELECT to_char(o.order_date, 'YYYY-MM') AS month, count(*)::int AS orders
          FROM orders o
          WHERE o.org_id = $1
          GROUP BY 1 ORDER BY 1`,
  },
  top_products_by_revenue: {
    uses: ["limit", "month"],
    sql: `SELECT p.name AS product, ${REVENUE} AS revenue, sum(oi.quantity)::int AS units
          FROM order_items oi
          JOIN orders o   ON o.org_id = oi.org_id AND o.order_id = oi.order_id
          JOIN products p ON p.org_id = oi.org_id AND p.product_id = oi.product_id
          WHERE oi.org_id = $1 AND ${month(3)}
          GROUP BY p.product_id, p.name
          ORDER BY revenue DESC, p.name LIMIT $2::int`,
  },
  top_products_by_units: {
    uses: ["limit", "month"],
    sql: `SELECT p.name AS product, sum(oi.quantity)::int AS units, ${REVENUE} AS revenue
          FROM order_items oi
          JOIN orders o   ON o.org_id = oi.org_id AND o.order_id = oi.order_id
          JOIN products p ON p.org_id = oi.org_id AND p.product_id = oi.product_id
          WHERE oi.org_id = $1 AND ${month(3)}
          GROUP BY p.product_id, p.name
          ORDER BY units DESC, p.name LIMIT $2::int`,
  },
  best_customers: {
    uses: ["limit", "month"],
    sql: `SELECT c.name AS customer, c.city AS city, ${REVENUE} AS revenue,
                 count(DISTINCT o.order_id)::int AS orders
          FROM customers c
          JOIN orders o       ON o.org_id = c.org_id AND o.customer_id = c.customer_id
          JOIN order_items oi ON oi.org_id = o.org_id AND oi.order_id = o.order_id
          WHERE c.org_id = $1 AND ${month(3)}
          GROUP BY c.customer_id, c.name, c.city
          ORDER BY revenue DESC, c.name LIMIT $2::int`,
  },
  revenue_by_category: {
    uses: ["month"],
    sql: `SELECT ca.name AS category, ${REVENUE} AS revenue
          FROM order_items oi
          JOIN orders o      ON o.org_id = oi.org_id AND o.order_id = oi.order_id
          JOIN products p    ON p.org_id = oi.org_id AND p.product_id = oi.product_id
          JOIN categories ca ON ca.org_id = p.org_id AND ca.category_id = p.category_id
          WHERE oi.org_id = $1 AND ${month(2)}
          GROUP BY ca.category_id, ca.name
          ORDER BY revenue DESC, ca.name`,
  },
  revenue_by_city: {
    uses: ["month"],
    sql: `SELECT c.city AS city, ${REVENUE} AS revenue
          FROM order_items oi
          JOIN orders o    ON o.org_id = oi.org_id AND o.order_id = oi.order_id
          JOIN customers c ON c.org_id = o.org_id AND c.customer_id = o.customer_id
          WHERE oi.org_id = $1 AND ${month(2)}
          GROUP BY c.city
          ORDER BY revenue DESC, c.city`,
  },
  average_order_value: {
    uses: ["month"],
    sql: `SELECT round(avg(t.total), 2)::float8 AS average_order_value, count(*)::int AS orders
          FROM (
            SELECT o.order_id, sum(oi.unit_price * oi.quantity) AS total
            FROM orders o
            JOIN order_items oi ON oi.org_id = o.org_id AND oi.order_id = o.order_id
            WHERE o.org_id = $1 AND ${month(2)}
            GROUP BY o.order_id
          ) t`,
  },
  repeat_customers: {
    uses: ["limit"],
    sql: `SELECT c.name AS customer, c.city AS city, count(*)::int AS orders
          FROM customers c
          JOIN orders o ON o.org_id = c.org_id AND o.customer_id = c.customer_id
          WHERE c.org_id = $1
          GROUP BY c.customer_id, c.name, c.city
          HAVING count(*) > 1
          ORDER BY orders DESC, c.name LIMIT $2::int`,
  },
  lowest_selling_products: {
    uses: ["limit"],
    sql: `SELECT p.name AS product, coalesce(sum(oi.quantity), 0)::int AS units
          FROM products p
          LEFT JOIN order_items oi ON oi.org_id = p.org_id AND oi.product_id = p.product_id
          WHERE p.org_id = $1
          GROUP BY p.product_id, p.name
          ORDER BY units, p.name LIMIT $2::int`,
  },
} satisfies Record<string, { uses: ("limit" | "month")[]; sql: string }>;

const QUESTION_NAMES = Object.keys(QUESTIONS) as [keyof typeof QUESTIONS, ...(keyof typeof QUESTIONS)[]];

// compare_designs: same sawal flat table par aur normalized tables par.
const COMPARE = {
  revenue_by_category: {
    flat: `SELECT category_name AS key, round(sum(unit_price * quantity), 2)::float8 AS revenue
           FROM staging.flat_sales WHERE org_id = $1 GROUP BY 1 ORDER BY 1`,
    normalized: `SELECT ca.name AS key, ${REVENUE} AS revenue
                 FROM order_items oi
                 JOIN products p    ON p.org_id = oi.org_id AND p.product_id = oi.product_id
                 JOIN categories ca ON ca.org_id = p.org_id AND ca.category_id = p.category_id
                 WHERE oi.org_id = $1
                 GROUP BY ca.category_id, ca.name ORDER BY 1`,
  },
  revenue_by_product: {
    flat: `SELECT product_name AS key, round(sum(unit_price * quantity), 2)::float8 AS revenue
           FROM staging.flat_sales WHERE org_id = $1 GROUP BY 1 ORDER BY 1`,
    normalized: `SELECT p.name AS key, ${REVENUE} AS revenue
                 FROM order_items oi
                 JOIN products p ON p.org_id = oi.org_id AND p.product_id = oi.product_id
                 WHERE oi.org_id = $1
                 GROUP BY p.product_id, p.name ORDER BY 1`,
  },
} as const;

const ANOMALIES = {
  multi_value_cells: `SELECT count(*)::int AS n FROM staging.flat_sales WHERE org_id = $1 AND product_name LIKE '%,%'`,
  customers_with_conflicting_cities: `SELECT count(*)::int AS n FROM (
      SELECT customer_email FROM staging.flat_sales WHERE org_id = $1 GROUP BY customer_email HAVING count(DISTINCT customer_city) > 1) t`,
  redundant_customer_copies: `SELECT (count(*) - count(DISTINCT customer_email))::int AS n FROM staging.flat_sales WHERE org_id = $1`,
};

const tableList = ["customers", "categories", "products", "orders", "order_items"];

export function registerSalesTools(server: McpServer, ctx: { orgId: string; query: Query }) {
  const { orgId, query } = ctx;
  const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  // ---------- 1. describe_schema ----------
  server.registerTool(
    "describe_schema",
    {
      title: "Describe the sales schema",
      description:
        "Show the sales database design: each table, its columns and types, its primary key and its foreign keys. " +
        "Use it when the user asks how the data is organised or why it is split into tables, " +
        "and before explaining a business answer. It takes no input and never returns sales rows.",
      inputSchema: z.object({}),
      outputSchema: z.object({
        tables: z.array(
          z.object({
            table: z.string(),
            columns: z.array(z.object({ name: z.string(), type: z.string(), nullable: z.boolean() })),
            constraints: z.array(z.object({ kind: z.string(), definition: z.string() })),
          }),
        ),
      }),
      annotations: readOnly,
    },
    async () => {
      try {
        const cols = await query(
          `SELECT table_name, column_name, data_type, is_nullable
           FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = ANY($1::text[])
           ORDER BY table_name, ordinal_position`,
          [tableList],
        );
        const cons = await query(
          `SELECT c.conrelid::regclass::text AS table_name,
                  CASE c.contype WHEN 'p' THEN 'primary key' WHEN 'f' THEN 'foreign key' ELSE 'unique' END AS kind,
                  pg_get_constraintdef(c.oid) AS definition
           FROM pg_constraint c
           WHERE c.connamespace = 'public'::regnamespace
             AND c.contype IN ('p', 'f', 'u')
             AND c.conrelid::regclass::text = ANY($1::text[])
           ORDER BY 1, c.contype DESC`,
          [tableList],
        );
        const tables = tableList.map((t) => ({
          table: t,
          columns: cols.rows
            .filter((r) => r.table_name === t)
            .map((r) => ({
              name: String(r.column_name),
              type: String(r.data_type),
              nullable: r.is_nullable === "YES",
            })),
          constraints: cons.rows
            .filter((r) => r.table_name === t)
            .map((r) => ({ kind: String(r.kind), definition: String(r.definition) })),
        }));
        const text = tables
          .map(
            (t) =>
              `${t.table}\n  columns: ${t.columns.map((c) => `${c.name} ${c.type}`).join(", ")}\n` +
              t.constraints.map((c) => `  ${c.kind}: ${c.definition}`).join("\n"),
          )
          .join("\n\n");
        return { content: [{ type: "text", text }], structuredContent: { tables } };
      } catch (err) {
        if (err instanceof TenantRouteError) return fail(err.message);
        console.error("describe_schema failed", (err as { code?: string }).code ?? "unknown");
        return fail("Could not read the schema right now. Try again in a moment.");
      }
    },
  );

  // ---------- 2. answer_business_question ----------
  server.registerTool(
    "answer_business_question",
    {
      title: "Answer a business question",
      description:
        "Answer one of ten named sales questions for the signed-in user's own company: monthly_revenue, " +
        "orders_per_month, top_products_by_revenue, top_products_by_units, best_customers, revenue_by_category, " +
        "revenue_by_city, average_order_value, repeat_customers, lowest_selling_products. " +
        "Pick the closest name; there is no free-form SQL. Optional 'limit' (1-20, default 5) applies to ranked " +
        "questions, and optional 'month' (YYYY-MM) narrows questions that support it. Revenue is unit_price x quantity.",
      inputSchema: z.object({
        question: z.enum(QUESTION_NAMES),
        limit: z.number().int().min(1).max(20).optional(),
        month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM").optional(),
      }),
      outputSchema: z.object({
        question: z.string(),
        rows: z.array(z.record(z.string(), z.unknown())),
      }),
      annotations: readOnly,
    },
    async ({ question, limit, month: m }) => {
      if (!orgId) return fail("403 Forbidden: no company on this sign-in.");
      const q = QUESTIONS[question];
      if (!q) return fail("Unknown question.");
      const params: unknown[] = [orgId];
      for (const u of q.uses) params.push(u === "limit" ? (limit ?? 5) : (m ?? null));
      try {
        const { rows } = await query(q.sql, params);
        return {
          content: [{ type: "text", text: `${question}${m ? ` (${m})` : ""}\n${table(rows)}` }],
          structuredContent: { question, rows },
        };
      } catch (err) {
        if (err instanceof TenantRouteError) return fail(err.message);
        console.error("answer_business_question failed", question, (err as { code?: string }).code ?? "unknown");
        return fail("Could not run that question right now. Try again in a moment.");
      }
    },
  );

  // ---------- 3. compare_designs ----------
  const money = z.object({ key: z.string(), revenue: z.number() });
  server.registerTool(
    "compare_designs",
    {
      title: "Compare flat table and normalized design",
      description:
        "Run the same question against the old flat spreadsheet (staging.flat_sales, the sample data) and " +
        "against the signed-in company's normalized tables, then report where the numbers differ and which " +
        "anomalies the flat design has. Use it when the user asks why the spreadsheet was wrong, or why " +
        "normalization matters. Questions: revenue_by_category, revenue_by_product.",
      inputSchema: z.object({ question: z.enum(["revenue_by_category", "revenue_by_product"]) }),
      outputSchema: z.object({
        question: z.string(),
        flat: z.array(money),
        normalized: z.array(money),
        differences: z.array(
          z.object({ key: z.string(), flat: z.number().nullable(), normalized: z.number().nullable() }),
        ),
        anomalies: z.object({
          multi_value_cells: z.number(),
          customers_with_conflicting_cities: z.number(),
          redundant_customer_copies: z.number(),
        }),
        note: z.string(),
      }),
      annotations: readOnly,
    },
    async ({ question }) => {
      if (!orgId) return fail("403 Forbidden: no company on this sign-in.");
      const c = COMPARE[question];
      if (!c) return fail("Unknown question.");
      try {
        const flatRes = await query(c.flat, [orgId]);
        const normRes = await query(c.normalized, [orgId]);
        const toRows = (rs: Row[]) => rs.map((r) => ({ key: String(r.key), revenue: Number(r.revenue) }));
        const flat = toRows(flatRes.rows);
        const normalized = toRows(normRes.rows);

        const fm = new Map(flat.map((r) => [r.key, r.revenue]));
        const nm = new Map(normalized.map((r) => [r.key, r.revenue]));
        const keys = [...new Set([...fm.keys(), ...nm.keys()])].sort();
        const differences = keys
          .map((key) => ({ key, flat: fm.get(key) ?? null, normalized: nm.get(key) ?? null }))
          .filter((d) => d.flat === null || d.normalized === null || Math.abs(d.flat - d.normalized) > 0.005);

        const anomalies = {
          multi_value_cells: 0,
          customers_with_conflicting_cities: 0,
          redundant_customer_copies: 0,
        };
        for (const k of Object.keys(ANOMALIES) as (keyof typeof ANOMALIES)[]) {
          const r = await query(ANOMALIES[k], [orgId]);
          anomalies[k] = Number(r.rows[0]?.n ?? 0);
        }

        const note =
          normalized.length === 0
            ? "This company has no rows in the normalized tables yet, so the comparison is one-sided. Run the seed script first."
            : "Flat side is the sample spreadsheet; normalized side is this company's data.";
        const text =
          `${question}: ${differences.length} difference(s)\n` +
          differences.map((d) => `${d.key}: flat=${d.flat ?? "-"} normalized=${d.normalized ?? "-"}`).join("\n") +
          `\nAnomalies in flat table: ${anomalies.multi_value_cells} multi-product cells, ` +
          `${anomalies.customers_with_conflicting_cities} customers with conflicting cities, ` +
          `${anomalies.redundant_customer_copies} redundant customer copies.\n${note}`;
        return {
          content: [{ type: "text", text }],
          structuredContent: { question, flat, normalized, differences, anomalies, note },
        };
      } catch (err) {
        if (err instanceof TenantRouteError) return fail(err.message);
        console.error("compare_designs failed", question, (err as { code?: string }).code ?? "unknown");
        return fail("Could not run the comparison right now. Try again in a moment.");
      }
    },
  );
}
