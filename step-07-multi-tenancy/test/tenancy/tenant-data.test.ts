// Cross-tenant suite: real shared and dedicated Neon databases.
// Company A (an intruder with no rows) tries to read the data of the shared
// company "demo" and the dedicated company "enterprise-demo". Every attempt
// must fail. Separate tests also check that RLS filters rows when a query has
// no WHERE clause at all.
import { describe, expect, it } from "vitest";
import { forTenant, getTenantRoute } from "../../src/db";
import { settingsKey } from "../../src/settings";
import type { MembersAdapter } from "../../src/members";
import type { TenantContext } from "../../src/tenant";
import {
  emptyDb,
  memoryKv,
  toolsForTenant,
} from "./helpers";

const SHARED: TenantContext = {
  orgId: "demo",
  userId: "user-shared",
  role: "admin",
  tier: "shared",
};
const DEDICATED: TenantContext = {
  orgId: "enterprise-demo",
  userId: "user-dedicated",
  role: "admin",
  tier: "enterprise",
};
const INTRUDER: TenantContext = {
  orgId: "tenancy-intruder",
  userId: "user-intruder",
  role: "admin",
  tier: "shared",
};
const INTRUDER_MEMBER: TenantContext = { ...INTRUDER, role: "member" };

const TABLES = [
  "customers",
  "categories",
  "products",
  "orders",
  "order_items",
  "staging.flat_sales",
  "company_settings",
  "tenants",
];

describe("do companies ek shared aur ek dedicated database par hain", () => {
  it("routes aur dono companies ke paas data hai", async () => {
    expect(await getTenantRoute(SHARED.orgId)).toEqual({
      tier: "shared",
      databaseBinding: "HYPERDRIVE",
    });
    expect(await getTenantRoute(DEDICATED.orgId)).toEqual({
      tier: "enterprise",
      databaseBinding: "HYPERDRIVE_ENTERPRISE",
    });

    for (const tenant of [SHARED, DEDICATED]) {
      const { rows } = await forTenant(tenant, (q) =>
        q("SELECT count(*)::int AS n FROM orders"),
      );
      expect(Number(rows[0]!.n), tenant.orgId).toBeGreaterThan(0);
    }

    const intruder = await forTenant(INTRUDER, (q) =>
      q("SELECT count(*)::int AS n FROM orders"),
    );
    expect(Number(intruder.rows[0]!.n)).toBe(0);
  }, 60_000);

  it("WHERE clause hatane par bhi RLS sirf apni company ki rows deta hai", async () => {
    for (const tenant of [SHARED, DEDICATED]) {
      const seen = await forTenant(tenant, async (q) => {
        const out: Record<string, string[]> = {};
        for (const table of TABLES) {
          // Jaan boojh kar koi WHERE nahi: RLS ko khud rows filter karni hain.
          const res = await q(`SELECT DISTINCT org_id FROM ${table}`);
          out[table] = res.rows.map((r) => String(r.org_id));
        }
        return out;
      });

      for (const table of TABLES) {
        // Dedicated database mein tenants table khali hai; maalik ka route
        // shared database ke tenants table mein rehta hai.
        const expected = table === "tenants" && tenant === DEDICATED ? [] : [tenant.orgId];
        expect(seen[table], `${tenant.orgId} / ${table}`).toEqual(expected);
      }
    }
  }, 60_000);

  it("intruder ko kisi bhi table se ek bhi row nahi milti", async () => {
    const counts = await forTenant(INTRUDER, async (q) => {
      const out: Record<string, number> = {};
      for (const table of TABLES) {
        const res = await q(`SELECT count(*)::int AS n FROM ${table}`);
        out[table] = Number(res.rows[0]!.n);
      }
      return out;
    });
    for (const table of TABLES) {
      expect(counts[table], table).toBe(0);
    }
  }, 60_000);
});

describe("guessed order IDs", () => {
  it("doosri company ka order ID guess karne par apni hi row milti hai ya kuch nahi", async () => {
    const target = await forTenant(DEDICATED, (q) =>
      q("SELECT order_id FROM orders ORDER BY order_id LIMIT 1"),
    );
    const orderId = Number(target.rows[0]!.order_id);
    expect(Number.isInteger(orderId)).toBe(true);

    for (const tenant of [SHARED, DEDICATED]) {
      const res = await forTenant(tenant, (q) =>
        q("SELECT order_id, org_id FROM orders WHERE order_id = $1", [orderId]),
      );
      expect(res.rows.length, tenant.orgId).toBe(1);
      expect(String(res.rows[0]!.org_id)).toBe(tenant.orgId);
    }

    const intruder = await forTenant(INTRUDER, (q) =>
      q("SELECT order_id, org_id FROM orders WHERE order_id = $1", [orderId]),
    );
    expect(intruder.rows).toEqual([]);
  }, 60_000);

  it("doosri company ka cursor ya filter intruder ko data nahi deta", async () => {
    const dedicatedTools = toolsForTenant(DEDICATED).tools;
    const first = await dedicatedTools.list_orders!.handler({ limit: 1 });
    expect(first.structuredContent.orders.length).toBe(1);
    expect(typeof first.structuredContent.nextCursor).toBe("string");

    const intruderTools = toolsForTenant(INTRUDER).tools;
    const stolen = await intruderTools.list_orders!.handler({
      cursor: first.structuredContent.nextCursor,
    });
    expect(stolen.structuredContent.orders).toEqual([]);

    const filtered = await intruderTools.list_orders!.handler({ customer: "Ali Raza" });
    expect(filtered.structuredContent.orders).toEqual([]);
  }, 60_000);
});

describe("tools, resources aur prompts", () => {
  it("intruder ko har data tool se khaali ya saaf inkar milta hai", async () => {
    const { kv, store } = memoryKv();
    const marker = JSON.stringify({ currency: "XAA", fiscalYearStartMonth: 11, salesThreshold: 999 });
    store.set(settingsKey(SHARED), marker);
    store.set(settingsKey(DEDICATED), marker);

    const binds: unknown[][] = [];
    const captured = toolsForTenant(INTRUDER, { kv, db: emptyDb(binds) });
    const tools = captured.tools;

    // Ye server resources aur prompts register hi nahi karta; note/resource URI
    // ka koi rasta nahi. Har tool ka input schema test/tenant.test.ts mein bhi hai.
    expect(captured.resources).toEqual([]);
    expect(captured.prompts).toEqual([]);
    expect(Object.keys(tools).sort()).toEqual(
      [
        "answer_business_question",
        "compare_designs",
        "create_order",
        "describe_schema",
        "get_company_settings",
        "get_sales_summary",
        "invite_member",
        "list_company_members",
        "list_my_companies",
        "list_orders",
        "remove_member",
        "update_company_settings",
        "whoami",
      ].sort(),
    );

    const who = await tools.whoami!.handler({
      orgId: DEDICATED.orgId,
      userId: DEDICATED.userId,
      organizationId: DEDICATED.orgId,
    });
    expect(who.structuredContent.orgId).toBe(INTRUDER.orgId);
    expect(JSON.stringify(who.structuredContent)).not.toContain(DEDICATED.orgId);

    const companies = await tools.list_my_companies!.handler({});
    expect(companies.structuredContent.companies).toEqual([]);

    binds.length = 0;
    const members = await tools.list_company_members!.handler({ orgId: DEDICATED.orgId });
    expect(members.structuredContent.members).toEqual([]);
    expect(binds).toEqual([[INTRUDER.orgId]]);
    expect(binds.flat()).not.toContain(DEDICATED.orgId);

    const settings = await tools.get_company_settings!.handler({});
    expect(settings.structuredContent).toEqual({
      currency: "USD",
      fiscalYearStartMonth: 1,
      salesThreshold: 0,
    });
    expect(JSON.stringify(settings.structuredContent)).not.toContain("XAA");
    expect(store.get(settingsKey({ orgId: INTRUDER.orgId }))).toBeTypeOf("string");

    const schema = await tools.describe_schema!.handler({});
    expect(schema.structuredContent.tables).toHaveLength(5);
    expect(JSON.stringify(schema.structuredContent)).not.toContain("Ali Raza");
    expect(JSON.stringify(schema.structuredContent)).not.toContain(SHARED.orgId);

    const revenue = await tools.answer_business_question!.handler({
      question: "monthly_revenue",
    });
    expect(revenue.structuredContent.rows).toEqual([]);

    const average = await tools.answer_business_question!.handler({
      question: "average_order_value",
    });
    expect(average.structuredContent.rows[0]).toMatchObject({ orders: 0 });

    for (const groupBy of ["month", "product", "customer"] as const) {
      const summary = await tools.get_sales_summary!.handler({ groupBy });
      expect(summary.structuredContent.rows, groupBy).toEqual([]);
    }

    for (const question of ["revenue_by_category", "revenue_by_product"] as const) {
      const compare = await tools.compare_designs!.handler({ question });
      expect(compare.structuredContent.flat, question).toEqual([]);
      expect(compare.structuredContent.normalized, question).toEqual([]);
      expect(Object.values(compare.structuredContent.anomalies), question).toEqual([0, 0, 0]);
    }

    const orders = await tools.list_orders!.handler({});
    expect(orders.structuredContent.orders).toEqual([]);

    const created = await tools.create_order!.handler({
      customer: "Ali Raza",
      items: [{ product: "Desk Lamp", quantity: 1 }],
    });
    expect(created.isError).toBe(true);
    expect(created.content[0].text).toContain("Customer not found");

    // Admin-only tools bhi member ko 403 dete hain; DB ya adapter chhuta hi nahi.
    const memberTools = toolsForTenant(INTRUDER_MEMBER, { kv }).tools;
    const memberUpdate = await memberTools.update_company_settings!.handler({ currency: "PKR" });
    expect(memberUpdate.isError).toBe(true);
    expect(memberUpdate.content[0].text).toContain("403");
    const memberList = await memberTools.list_company_members!.handler({});
    expect(memberList.isError).toBe(true);
    expect(memberList.content[0].text).toContain("403");
    const memberInvite = await memberTools.invite_member!.handler({ email: "new@example.test" });
    expect(memberInvite.isError).toBe(true);
    expect(memberInvite.content[0].text).toContain("403");
    const memberRemove = await memberTools.remove_member!.handler({ email: "new@example.test" });
    expect(memberRemove.isError).toBe(true);
    expect(memberRemove.content[0].text).toContain("403");
  }, 120_000);

  it("admin of A invite/remove kare to organizationId sirf A hota hai", async () => {
    const calls: { method: string; organizationId?: string }[] = [];
    const adapter = {
      findMemberByEmail: async (arg: { email: string; organizationId: string }) => {
        calls.push({ method: "findMemberByEmail", organizationId: arg.organizationId });
        return null;
      },
      findPendingInvitation: async (arg: { email: string; organizationId: string }) => {
        calls.push({ method: "findPendingInvitation", organizationId: arg.organizationId });
        return [];
      },
      createInvitation: async (arg: {
        invitation: { email: string; role: string; organizationId: string };
      }) => {
        calls.push({ method: "createInvitation", organizationId: arg.invitation.organizationId });
        return {
          id: "inv-1",
          email: arg.invitation.email,
          role: arg.invitation.role,
          organizationId: arg.invitation.organizationId,
          status: "pending",
          expiresAt: new Date(Date.now() + 3_600_000),
          inviterId: SHARED.userId,
        };
      },
    } as unknown as MembersAdapter;

    const tools = toolsForTenant(SHARED, {
      getAdapter: async () => adapter,
    }).tools;

    const invited = await tools.invite_member!.handler({
      email: "new@example.test",
      organizationId: DEDICATED.orgId,
      orgId: DEDICATED.orgId,
    });
    expect(invited.isError).toBeFalsy();
    expect(invited.structuredContent.invitationId).toBe("inv-1");
    const removed = await tools.remove_member!.handler({
      email: "new@example.test",
      organizationId: DEDICATED.orgId,
    });
    expect(removed.isError).toBe(true);
    expect(removed.content[0].text).toContain("No member");

    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect(call.organizationId, `${call.method}`).toBe(SHARED.orgId);
      expect(call.organizationId).not.toBe(DEDICATED.orgId);
    }
  }, 30_000);

  it("KV cache key ek company ka data doosri company ko nahi deti", async () => {
    expect(settingsKey(SHARED)).not.toBe(settingsKey(DEDICATED));

    const marker = {
      currency: "XAA",
      fiscalYearStartMonth: 11,
      salesThreshold: 999,
    };

    const first = memoryKv();
    first.store.set(settingsKey(DEDICATED), JSON.stringify(marker));
    const sharedSettings = await toolsForTenant(SHARED, { kv: first.kv }).tools
      .get_company_settings!.handler({});
    expect(sharedSettings.structuredContent).toEqual({
      currency: "USD",
      fiscalYearStartMonth: 1,
      salesThreshold: 0,
    });
    expect(sharedSettings.structuredContent).not.toEqual(marker);

    const second = memoryKv();
    second.store.set(settingsKey(SHARED), JSON.stringify(marker));
    const dedicatedSettings = await toolsForTenant(DEDICATED, { kv: second.kv }).tools
      .get_company_settings!.handler({});
    expect(dedicatedSettings.structuredContent).toEqual({
      currency: "USD",
      fiscalYearStartMonth: 1,
      salesThreshold: 0,
    });
    expect(dedicatedSettings.structuredContent).not.toEqual(marker);
  }, 60_000);
});
