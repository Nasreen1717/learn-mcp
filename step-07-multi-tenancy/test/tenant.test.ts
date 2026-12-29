// Step 07: tenant context aur helpers ke unit tests. Asli Neon/Cloudflare nahi, sirf logic.
import { describe, expect, it } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { registerCompanyTools } from "../src/company-tools";
import { registerMemberTools } from "../src/members";
import { registerSalesTools } from "../src/sales-tools";
import { registerOrderTools } from "../src/order-tools";
import { registerSettingsTools } from "../src/settings";
import {
  getMembership,
  resolveTenant,
  tenantEnvelope,
  tenantFromAuthInfo,
  tenantKey,
  tenantObjectName,
  type TenantContext,
  type TenantLookup,
  type TenantTier,
} from "../src/tenant";

const COMPANY_A = "org-a";
const COMPANY_B = "org-b";
const USER = "user-1";

type Member = { userId: string; orgId: string; role: string };

// Nakli member table: sirf wo rows jo test ne di hain.
function lookupFor(rows: Member[], tier: TenantTier = "shared"): TenantLookup {
  return {
    membership: async (userId, orgId) => {
      const row = rows.find((r) => r.userId === userId && r.orgId === orgId);
      return row ? { role: row.role } : null;
    },
    tier: async () => tier,
  };
}

type ToolEntry = { config: any; handler: (args: any) => Promise<any> };

function captureTools(register: (server: McpServer) => void): Record<string, ToolEntry> {
  const tools: Record<string, ToolEntry> = {};
  const fake = {
    registerTool: (name: string, config: unknown, handler: (args: any) => Promise<any>) => {
      tools[name] = { config, handler };
    },
  };
  register(fake as unknown as McpServer);
  return tools;
}

describe("resolveTenant: tenant context sirf verified token aur D1 se", () => {
  it("token ke orgId, user, fresh role aur tier se context banta hai", async () => {
    const res = await resolveTenant(
      { sub: USER, orgId: COMPANY_A },
      lookupFor([{ userId: USER, orgId: COMPANY_A, role: "admin" }], "enterprise"),
    );
    expect(res).toEqual({
      ok: true,
      tenant: { orgId: COMPANY_A, userId: USER, role: "admin", tier: "enterprise" },
    });
  });

  it("company claim ke baghair token refuse hota hai", async () => {
    const res = await resolveTenant({ sub: USER }, lookupFor([]));
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(403);
      expect(res.error).toContain("Reconnect");
    }
  });

  it("user claim ke baghair token 401 milta hai", async () => {
    const res = await resolveTenant({ orgId: COMPANY_A }, lookupFor([]));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(401);
  });

  it("removed member ka token agle request par refuse hota hai", async () => {
    // Pehle member tha, ab member table mein row nahi.
    const res = await resolveTenant({ sub: USER, orgId: COMPANY_A }, lookupFor([]));
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(403);
      expect(res.error).toContain("no longer a member");
    }
  });

  it("company B ka claim, magar sirf company A ki membership: refuse", async () => {
    const res = await resolveTenant(
      { sub: USER, orgId: COMPANY_B },
      lookupFor([{ userId: USER, orgId: COMPANY_A, role: "owner" }]),
    );
    expect(res.ok).toBe(false);
  });

  it("role hamesha member table se aata hai, token ke kisi role claim se nahi", async () => {
    const claims = { sub: USER, orgId: COMPANY_A, role: "admin" };
    const res = await resolveTenant(
      claims,
      lookupFor([{ userId: USER, orgId: COMPANY_A, role: "member" }]),
    );
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.tenant.role).toBe("member");
  });

  it("tier na diya jaye to shared default hota hai", async () => {
    const res = await resolveTenant(
      { sub: USER, orgId: COMPANY_A },
      { membership: async () => ({ role: "member" }) },
    );
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.tenant.tier).toBe("shared");
  });
});

describe("getMembership", () => {
  it("member table se userId aur orgId bind karke role padhta hai", async () => {
    const binds: unknown[][] = [];
    const db = {
      prepare: (sql: string) => {
        expect(sql).toContain("FROM member");
        return {
          bind: (...args: unknown[]) => {
            binds.push(args);
            return { first: async () => ({ role: "admin" }) };
          },
        };
      },
    } as unknown as D1Database;

    expect(await getMembership(db, USER, COMPANY_A)).toEqual({ role: "admin" });
    expect(binds).toEqual([[USER, COMPANY_A]]);
  });
});

describe("tenant-scoped helpers", () => {
  const base: TenantContext = { orgId: COMPANY_A, userId: USER, role: "admin", tier: "shared" };

  it("tenantKey company se shuru hoti hai aur do companies ki key alag hoti hai", () => {
    expect(tenantKey(base, "settings")).toBe("org:org-a:settings");
    expect(tenantKey(base, "user", USER, "settings")).toBe("org:org-a:user:user-1:settings");
    expect(tenantKey({ orgId: COMPANY_A }, "settings")).not.toBe(tenantKey({ orgId: COMPANY_B }, "settings"));
  });

  it("tenantKey khali company ya ghalat part refuse karti hai", () => {
    expect(() => tenantKey({ orgId: "" }, "settings")).toThrow();
    expect(() => tenantKey(base)).toThrow();
    expect(() => tenantKey(base, "")).toThrow();
    expect(() => tenantKey(base, "a:b")).toThrow();
  });

  it("tenantObjectName company aur user dono se banta hai", () => {
    expect(tenantObjectName(base)).toBe("org:org-a:user:user-1");
    expect(tenantObjectName({ orgId: COMPANY_A, userId: "user-2" })).not.toBe(tenantObjectName(base));
    expect(tenantObjectName({ orgId: COMPANY_B, userId: USER })).not.toBe(tenantObjectName(base));
    expect(() => tenantObjectName({ orgId: "", userId: USER })).toThrow();
  });

  it("tenantEnvelope sirf orgId, userId aur requestId rakhta hai", () => {
    expect(tenantEnvelope(base, "req-1")).toEqual({
      orgId: COMPANY_A,
      userId: USER,
      requestId: "req-1",
    });
    expect(() => tenantEnvelope(base, "")).toThrow();
  });

  it("tenantFromAuthInfo authInfo.extra se context wapas padhta hai", () => {
    expect(
      tenantFromAuthInfo({
        token: "",
        clientId: "client",
        scopes: [],
        extra: { orgId: COMPANY_A, userId: USER, role: "admin", tier: "enterprise" },
      }),
    ).toEqual({ orgId: COMPANY_A, userId: USER, role: "admin", tier: "enterprise" });
    expect(tenantFromAuthInfo(undefined)).toEqual({ orgId: "", userId: "", role: "", tier: "shared" });
  });
});

describe("company tools tenant context se company lete hain", () => {
  const admin: TenantContext = { orgId: COMPANY_A, userId: USER, role: "admin", tier: "shared" };

  it("demoted admin (ab member) admin tool par 403 paata hai aur DB ko hantha nahi", async () => {
    const resolved = await resolveTenant(
      { sub: USER, orgId: COMPANY_A },
      lookupFor([{ userId: USER, orgId: COMPANY_A, role: "member" }]),
    );
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;

    const db = {
      prepare: () => {
        throw new Error("member ko DB touch karna nahi chahiye");
      },
    } as unknown as D1Database;
    const tools = captureTools((server) =>
      registerCompanyTools(server, { tenant: resolved.tenant, db }),
    );
    const res = await tools.list_company_members!.handler({});
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("403");
  });

  it("tool argument mein doosri company ka id ho to bhi apni hi company query hoti hai", async () => {
    const binds: unknown[][] = [];
    const db = {
      prepare: () => ({
        bind: (...args: unknown[]) => {
          binds.push(args);
          return { all: async () => ({ results: [] }) };
        },
      }),
    } as unknown as D1Database;
    const tools = captureTools((server) => registerCompanyTools(server, { tenant: admin, db }));

    const res = await tools.list_company_members!.handler({ orgId: COMPANY_B, user_id: "user-2" });
    expect(res.isError).toBeFalsy();
    expect(binds).toEqual([[COMPANY_A]]);
    expect(binds.flat()).not.toContain(COMPANY_B);
  });

  it("whoami args ko nazar andaz karta hai aur resolved tenant batata hai", async () => {
    const db = {} as D1Database;
    const tools = captureTools((server) => registerCompanyTools(server, { tenant: admin, db }));
    const res = await tools.whoami!.handler({ orgId: COMPANY_B, userId: "user-2" });
    expect(res.structuredContent).toEqual({
      userId: USER,
      orgId: COMPANY_A,
      role: "admin",
      tier: "shared",
    });
  });

  it("list_my_companies sirf apni memberships dikhata hai aur current connection mark karta hai", async () => {
    const binds: unknown[][] = [];
    const db = {
      prepare: (sql: string) => {
        expect(sql).toContain("FROM member");
        expect(sql).toContain("JOIN organization");
        return {
          bind: (...args: unknown[]) => {
            binds.push(args);
            return {
              all: async () => ({
                results: [
                  { orgId: COMPANY_A, name: "Alpha", role: "admin" },
                  { orgId: COMPANY_B, name: "Beta", role: "member" },
                ],
              }),
            };
          },
        };
      },
    } as unknown as D1Database;
    const memberTenant: TenantContext = { ...admin, role: "member" };
    const tools = captureTools((server) =>
      registerCompanyTools(server, { tenant: memberTenant, db }),
    );
    const res = await tools.list_my_companies!.handler({ orgId: COMPANY_B });
    expect(res.isError).toBeFalsy();
    expect(binds).toEqual([[USER]]);
    expect(res.structuredContent).toEqual({
      companies: [
        { orgId: COMPANY_A, name: "Alpha", role: "admin", current: true },
        { orgId: COMPANY_B, name: "Beta", role: "member", current: false },
      ],
    });
    expect(res.content[0].text).toContain("reconnect");
    expect(res.content[0].text).toContain("current connection");
  });

  it("koi bhi tool input mein org ya user id nahi maangta", () => {
    const db = {} as D1Database;
    const tools = captureTools((server) => {
      registerCompanyTools(server, { tenant: admin, db });
      registerSettingsTools(server, { tenant: admin, kv: {} as KVNamespace });
      registerMemberTools(server, {
        tenant: admin,
        baseUrl: "https://example.test",
        getAdapter: async () => {
          throw new Error("not called");
        },
      });
      registerSalesTools(server, {
        orgId: COMPANY_A,
        query: async () => ({ rows: [] }),
      });
      registerOrderTools(server, { orgId: COMPANY_A, tier: "shared" });
    });
    const forbidden = ["orgId", "org_id", "companyId", "company_id", "tenantId", "tenant_id", "userId", "user_id"];

    function keys(node: unknown, out: string[] = []): string[] {
      if (!node || typeof node !== "object") return out;
      const obj = node as Record<string, unknown>;
      if (obj.properties && typeof obj.properties === "object") {
        for (const [key, value] of Object.entries(obj.properties as Record<string, unknown>)) {
          out.push(key);
          keys(value, out);
        }
      }
      if (obj.items) keys(obj.items, out);
      return out;
    }

    expect(Object.keys(tools).length).toBeGreaterThanOrEqual(13);
    for (const [name, tool] of Object.entries(tools)) {
      const json = z.toJSONSchema(tool.config.inputSchema) as unknown;
      const inputKeys = keys(json);
      for (const key of inputKeys) {
        expect(forbidden, `${name}.${key}`).not.toContain(key);
      }
    }
  });
});
