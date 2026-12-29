// Step 06: orders ke tools. Company hamesha token se aati hai, input se kabhi nahi.
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import { forTenant } from "./db";
import { TenantRouteError, type TenantTier } from "./tenant";

function fail(message: string) {
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

// Cursor = pichle page ki aakhri row (date aur order id), base64 mein.
const encodeCursor = (date: string, id: number) => btoa(`${date}|${id}`);

function decodeCursor(cursor: string): { date: string; id: number } | null {
  try {
    const m = /^(\d{4}-\d{2}-\d{2})\|(\d{1,9})$/.exec(atob(cursor));
    if (!m || !z.iso.date().safeParse(m[1]).success) return null;
    return { date: m[1]!, id: Number(m[2]) };
  } catch {
    return null;
  }
}

// ILIKE mein % aur _ ka khaas matlab hota hai, is liye unhein escape karte hain.
const like = (s?: string) => (s ? `%${s.replace(/[\\%_]/g, "\\$&")}%` : null);

const LIST_SQL = `
  SELECT o.order_id, to_char(o.order_date, 'YYYY-MM-DD') AS order_date, c.name AS customer,
         count(*)::int AS lines,
         round(sum(oi.unit_price * oi.quantity), 2)::float8 AS total
  FROM orders o
  JOIN customers c    ON c.org_id = o.org_id AND c.customer_id = o.customer_id
  JOIN order_items oi ON oi.org_id = o.org_id AND oi.order_id = o.order_id
  WHERE o.org_id = $1
    AND ($2::date IS NULL OR o.order_date >= $2::date)
    AND ($3::date IS NULL OR o.order_date <= $3::date)
    AND ($4::text IS NULL OR c.name ILIKE $4)
    AND ($5::text IS NULL OR EXISTS (
          SELECT 1 FROM order_items x
          JOIN products p ON p.org_id = x.org_id AND p.product_id = x.product_id
          WHERE x.org_id = o.org_id AND x.order_id = o.order_id AND p.name ILIKE $5))
    AND ($6::date IS NULL OR (o.order_date, o.order_id) < ($6::date, $7::int))
  GROUP BY o.order_id, o.order_date, c.name
  ORDER BY o.order_date DESC, o.order_id DESC
  LIMIT $8::int`;

// Teen fixed queries. Model sirf groupBy chunta hai, SQL nahi likhta.
const summarySql = (key: string, group: string, join: string, order: string) => `
  SELECT ${key} AS key, count(DISTINCT o.order_id)::int AS orders,
         round(sum(oi.unit_price * oi.quantity), 2)::float8 AS revenue
  FROM orders o
  JOIN order_items oi ON oi.org_id = o.org_id AND oi.order_id = o.order_id
  ${join}
  WHERE o.org_id = $1
    AND ($2::date IS NULL OR o.order_date >= $2::date)
    AND ($3::date IS NULL OR o.order_date <= $3::date)
  GROUP BY ${group}
  ORDER BY ${order}
  LIMIT $4::int`;

const SUMMARY_SQL = {
  month: summarySql("to_char(o.order_date, 'YYYY-MM')", "1", "", "1 DESC"),
  product: summarySql(
    "p.name",
    "p.product_id, p.name",
    "JOIN products p ON p.org_id = oi.org_id AND p.product_id = oi.product_id",
    "revenue DESC, p.name",
  ),
  customer: summarySql(
    "c.name",
    "c.customer_id, c.name",
    "JOIN customers c ON c.org_id = o.org_id AND c.customer_id = o.customer_id",
    "revenue DESC, c.name",
  ),
};

export function registerOrderTools(server: McpServer, ctx: { orgId: string; tier: TenantTier }) {
  server.registerTool(
    "list_orders",
    {
      title: "List orders",
      description:
        "List the signed-in user's company orders, newest first, one page at a time. Optional filters: " +
        "'from' and 'to' dates (YYYY-MM-DD, inclusive), 'customer' and 'product' (part of a name). " +
        "If the result has nextCursor, pass it as 'cursor' with the same filters to get the next page. " +
        "For totals by month, product or customer, do not page through orders.",
      inputSchema: z.object({
        from: z.iso.date().optional(),
        to: z.iso.date().optional(),
        customer: z.string().min(1).max(100).optional(),
        product: z.string().min(1).max(100).optional(),
        limit: z.number().int().min(1).max(50).optional(),
        cursor: z.string().max(100).optional(),
      }),
      outputSchema: z.object({
        orders: z.array(
          z.object({
            orderId: z.number(),
            date: z.string(),
            customer: z.string(),
            lines: z.number(),
            total: z.number(),
          }),
        ),
        nextCursor: z.string().nullable(),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ from, to, customer, product, limit, cursor }) => {
      if (!ctx.orgId) return fail("403 Forbidden: no company on this sign-in.");
      const after = cursor ? decodeCursor(cursor) : null;
      if (cursor && !after) return fail("Invalid cursor. Call list_orders again without a cursor.");
      const size = limit ?? 20;
      try {
        // Ek row zyada mangte hain, taake pata chale agla page hai ya nahi.
        const { rows } = await forTenant(ctx, (q) =>
          q(LIST_SQL, [
            ctx.orgId,
            from ?? null,
            to ?? null,
            like(customer),
            like(product),
            after?.date ?? null,
            after?.id ?? null,
            size + 1,
          ]),
        );
        const orders = rows.slice(0, size).map((r) => ({
          orderId: Number(r.order_id),
          date: String(r.order_date),
          customer: String(r.customer),
          lines: Number(r.lines),
          total: Number(r.total),
        }));
        const last = orders.at(-1);
        const nextCursor = rows.length > size && last ? encodeCursor(last.date, last.orderId) : null;
        const list = orders.length
          ? orders.map((o) => `#${o.orderId} | ${o.date} | ${o.customer} | ${o.lines} lines | ${o.total}`).join("\n")
          : "No orders found.";
        const text = nextCursor ? `${list}\nnextCursor: ${nextCursor}` : list;
        return { content: [{ type: "text", text }], structuredContent: { orders, nextCursor } };
      } catch (err) {
        if (err instanceof TenantRouteError) return fail(err.message);
        console.error("list_orders failed", (err as { code?: string }).code ?? "unknown");
        return fail("Could not list orders right now. Try again in a moment.");
      }
    },
  );

  server.registerTool(
    "get_sales_summary",
    {
      title: "Get sales summary",
      description:
        "Totals (orders and revenue) for the signed-in user's company, grouped by month, product or customer. " +
        "Optional 'from' and 'to' dates (YYYY-MM-DD, inclusive). 'limit' (1-50, default 12) keeps the latest " +
        "months, or the top products or customers by revenue. Use it instead of paging through list_orders.",
      inputSchema: z.object({
        groupBy: z.enum(["month", "product", "customer"]),
        from: z.iso.date().optional(),
        to: z.iso.date().optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      outputSchema: z.object({
        groupBy: z.string(),
        rows: z.array(z.object({ key: z.string(), orders: z.number(), revenue: z.number() })),
        truncated: z.boolean(),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ groupBy, from, to, limit }) => {
      if (!ctx.orgId) return fail("403 Forbidden: no company on this sign-in.");
      const size = limit ?? 12;
      try {
        const res = await forTenant(ctx, (q) =>
          q(SUMMARY_SQL[groupBy], [ctx.orgId, from ?? null, to ?? null, size + 1]),
        );
        const rows = res.rows.slice(0, size).map((r) => ({
          key: String(r.key),
          orders: Number(r.orders),
          revenue: Number(r.revenue),
        }));
        // Month naye se purane aate hain, dikhane ke liye seedha kar dete hain.
        if (groupBy === "month") rows.reverse();
        const truncated = res.rows.length > size;
        const body = rows.length
          ? rows.map((r) => `${r.key} | ${r.orders} orders | ${r.revenue}`).join("\n")
          : "No sales found.";
        const text = truncated ? `${body}\n(More rows exist. Raise limit or narrow the dates.)` : body;
        return { content: [{ type: "text", text }], structuredContent: { groupBy, rows, truncated } };
      } catch (err) {
        if (err instanceof TenantRouteError) return fail(err.message);
        console.error("get_sales_summary failed", (err as { code?: string }).code ?? "unknown");
        return fail("Could not build the summary right now. Try again in a moment.");
      }
    },
  );

  server.registerTool(
    "create_order",
    {
      title: "Create order",
      description:
        "Record a new sales order, dated today, for an existing customer of the signed-in user's company. " +
        "'customer' is the exact customer name or email. 'items' lists exact product names with quantities, " +
        "each product once. Prices come from the catalog, never from the input. This writes data and each " +
        "call creates a new order, so confirm the details with the user first and do not retry after success.",
      inputSchema: z.object({
        customer: z.string().trim().min(1).max(200),
        items: z
          .array(
            z.object({
              product: z.string().trim().min(1).max(100),
              quantity: z.number().int().min(1).max(1000),
            }),
          )
          .min(1)
          .max(20),
      }),
      outputSchema: z.object({
        orderId: z.number(),
        date: z.string(),
        customer: z.string(),
        items: z.array(z.object({ product: z.string(), quantity: z.number(), unitPrice: z.number() })),
        total: z.number(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ customer, items }) => {
      if (!ctx.orgId) return fail("403 Forbidden: no company on this sign-in.");
      const names = items.map((i) => i.product.toLowerCase());
      if (new Set(names).size !== names.length) {
        return fail("Each product can appear only once. Add the quantities together and try again.");
      }
      try {
        // Sab kuch ek transaction mein: koi bhi insert fail ho to poora order wapas.
        const result = await forTenant(ctx, async (q) => {
          const found = await q(
            `SELECT customer_id, name FROM customers
             WHERE org_id = $1 AND (lower(name) = lower($2) OR lower(email) = lower($2))
             LIMIT 2`,
            [ctx.orgId, customer],
          );
          if (found.rows.length === 0) return { error: "Customer not found. Use the exact name or email." };
          if (found.rows.length > 1) return { error: "More than one customer has that name. Use the email." };
          const buyer = found.rows[0]!;

          const products = await q(
            `SELECT product_id, name FROM products WHERE org_id = $1 AND lower(name) = ANY($2::text[])`,
            [ctx.orgId, names],
          );
          const byName = new Map(products.rows.map((p) => [String(p.name).toLowerCase(), p]));
          const missing = items.filter((i) => !byName.has(i.product.toLowerCase())).map((i) => i.product);
          if (missing.length) {
            return {
              error: `Product not found: ${missing.join(", ")}. get_sales_summary by product shows names that have sold.`,
            };
          }

          // Lock: ek company ke do orders ek saath same order_id na le sakein.
          await q(`SELECT pg_advisory_xact_lock(hashtext($1))`, [ctx.orgId]);
          const order = await q(
            `INSERT INTO orders (org_id, order_id, customer_id, order_date)
             SELECT $1, coalesce(max(order_id), 0) + 1, $2::int, current_date FROM orders WHERE org_id = $1
             RETURNING order_id, to_char(order_date, 'YYYY-MM-DD') AS order_date`,
            [ctx.orgId, buyer.customer_id],
          );
          const orderId = Number(order.rows[0]!.order_id);

          const lines: { product: string; quantity: number; unitPrice: number }[] = [];
          for (const item of items) {
            const p = byName.get(item.product.toLowerCase())!;
            // unit_price abhi ki catalog price se copy hoti hai (step 5 ka design).
            const line = await q(
              `INSERT INTO order_items (org_id, order_id, product_id, unit_price, quantity)
               SELECT org_id, $2::int, product_id, list_price, $4::int
               FROM products WHERE org_id = $1 AND product_id = $3::int
               RETURNING unit_price::float8 AS unit_price`,
              [ctx.orgId, orderId, p.product_id, item.quantity],
            );
            if (line.rows.length !== 1) throw new Error("order line not inserted");
            lines.push({
              product: String(p.name),
              quantity: item.quantity,
              unitPrice: Number(line.rows[0]!.unit_price),
            });
          }
          return {
            order: {
              orderId,
              date: String(order.rows[0]!.order_date),
              customer: String(buyer.name),
              items: lines,
              total: Math.round(lines.reduce((t, l) => t + l.unitPrice * l.quantity, 0) * 100) / 100,
            },
          };
        });
        if (!result.order) return fail(result.error);
        const o = result.order;
        const text =
          `Order #${o.orderId} created for ${o.customer} on ${o.date}. Total ${o.total}\n` +
          o.items.map((l) => `${l.product} x ${l.quantity} @ ${l.unitPrice}`).join("\n");
        return { content: [{ type: "text", text }], structuredContent: o };
      } catch (err) {
        if (err instanceof TenantRouteError) return fail(err.message);
        console.error("create_order failed", (err as { code?: string }).code ?? "unknown");
        return fail("Could not confirm the order. Check list_orders before trying again.");
      }
    },
  );
}
