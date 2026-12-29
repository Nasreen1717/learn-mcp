// Step 07: company settings ka KV cache aur admin check. Asli Neon/KV nahi, nakli runner aur KV.
import { describe, expect, it } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";
import {
  DEFAULT_SETTINGS,
  getCompanySettings,
  SETTINGS_CACHE_TTL_SECONDS,
  settingsKey,
  updateCompanySettings,
  registerSettingsTools,
} from "../src/settings";
import type { TenantContext } from "../src/tenant";

const COMPANY_A = "org-a";
const COMPANY_B = "org-b";
const USER = "user-1";

function fakeKv() {
  const store = new Map<string, string>();
  const puts: { key: string; options?: unknown }[] = [];
  const kv = {
    get: async (key: string, type?: string) => {
      const value = store.get(key);
      if (value === undefined) return null;
      return type === "json" ? JSON.parse(value) : value;
    },
    put: async (key: string, value: string, options?: unknown) => {
      store.set(key, value);
      puts.push({ key, options });
    },
    delete: async (key: string) => {
      store.delete(key);
    },
  } as unknown as KVNamespace;
  return { kv, store, puts };
}

function captureTools(register: (server: McpServer) => void): Record<string, (args: any) => Promise<any>> {
  const tools: Record<string, (args: any) => Promise<any>> = {};
  const fake = {
    registerTool: (name: string, _config: unknown, handler: (args: any) => Promise<any>) => {
      tools[name] = handler;
    },
  };
  register(fake as unknown as McpServer);
  return tools;
}

const admin: TenantContext = { orgId: COMPANY_A, userId: USER, role: "admin", tier: "shared" };
const member: TenantContext = { orgId: COMPANY_A, userId: USER, role: "member", tier: "shared" };

describe("company settings cache", () => {
  it("cache hit par Neon ko chhuta hi nahi", async () => {
    const { kv, store } = fakeKv();
    store.set(
      settingsKey({ orgId: COMPANY_A }),
      JSON.stringify({ currency: "PKR", fiscalYearStartMonth: 7, salesThreshold: 5000 }),
    );
    let dbCalled = false;
    const result = await getCompanySettings({ orgId: COMPANY_A, tier: "shared" }, kv, async () => {
      dbCalled = true;
      return DEFAULT_SETTINGS;
    });
    expect(dbCalled).toBe(false);
    expect(result).toEqual({ currency: "PKR", fiscalYearStartMonth: 7, salesThreshold: 5000 });
  });

  it("cache miss par Neon se parhta hai aur company ki key mein cache karta hai", async () => {
    const { kv, store, puts } = fakeKv();
    const result = await getCompanySettings({ orgId: COMPANY_A, tier: "shared" }, kv, async (ctx, fn) => {
      expect(ctx.orgId).toBe(COMPANY_A);
      return fn(async () => ({
        rows: [{ currency: "PKR", fiscal_year_start_month: "7", sales_threshold: "5000.50" }],
      }));
    });
    expect(result).toEqual({ currency: "PKR", fiscalYearStartMonth: 7, salesThreshold: 5000.5 });
    expect(store.get("org:org-a:settings")).toBe(JSON.stringify(result));
    expect(store.has("org:org-b:settings")).toBe(false);
    expect(puts[0]?.options).toEqual({ expirationTtl: SETTINGS_CACHE_TTL_SECONDS });
  });

  it("row na ho to default settings aati hain", async () => {
    const { kv } = fakeKv();
    const result = await getCompanySettings({ orgId: COMPANY_A, tier: "shared" }, kv, async (_ctx, fn) =>
      fn(async () => ({ rows: [] })),
    );
    expect(result).toEqual(DEFAULT_SETTINGS);
  });

  it("kharab cache value ko nazar andaz karke Neon se dobara parhta hai", async () => {
    const { kv, store } = fakeKv();
    store.set("org:org-a:settings", JSON.stringify({ currency: "not-a-code" }));
    const result = await getCompanySettings({ orgId: COMPANY_A, tier: "shared" }, kv, async (_ctx, fn) =>
      fn(async () => ({ rows: [{ currency: "USD", fiscal_year_start_month: 1, sales_threshold: "0" }] })),
    );
    expect(result).toEqual({ currency: "USD", fiscalYearStartMonth: 1, salesThreshold: 0 });
    expect(JSON.parse(store.get("org:org-a:settings")!).currency).toBe("USD");
  });

  it("update purani row par patch lagata hai aur cache key delete karta hai", async () => {
    const { kv, store } = fakeKv();
    store.set("org:org-a:settings", JSON.stringify({ currency: "USD", fiscalYearStartMonth: 1, salesThreshold: 0 }));
    let inserted: unknown[] = [];
    const saved = await updateCompanySettings({ orgId: COMPANY_A, tier: "shared" }, kv, { currency: "PKR" }, async (ctx, fn) => {
      expect(ctx.orgId).toBe(COMPANY_A);
      return fn(async (sql, params = []) => {
        if (sql.startsWith("SELECT")) {
          return { rows: [{ currency: "EUR", fiscal_year_start_month: "4", sales_threshold: "100" }] };
        }
        inserted = params;
        return { rows: [{ currency: "PKR", fiscal_year_start_month: "4", sales_threshold: "100" }] };
      });
    });
    expect(saved).toEqual({ currency: "PKR", fiscalYearStartMonth: 4, salesThreshold: 100 });
    expect(inserted).toEqual([COMPANY_A, "PKR", 4, 100]);
    expect(store.has("org:org-a:settings")).toBe(false);
    expect(store.has("org:org-b:settings")).toBe(false);
  });

  it("pehli dafa update par baqi fields default se leta hai", async () => {
    const { kv } = fakeKv();
    const saved = await updateCompanySettings(
      { orgId: COMPANY_A, tier: "shared" },
      kv,
      { fiscalYearStartMonth: 7 },
      async (_ctx, fn) =>
        fn(async (sql, params = []) => {
          if (sql.startsWith("SELECT")) return { rows: [] };
          expect(params).toEqual([COMPANY_A, "USD", 7, 0]);
          return { rows: [{ currency: "USD", fiscal_year_start_month: "7", sales_threshold: "0" }] };
        }),
    );
    expect(saved).toEqual({ currency: "USD", fiscalYearStartMonth: 7, salesThreshold: 0 });
  });

  it("do companies ki cache keys alag hain", () => {
    expect(settingsKey({ orgId: COMPANY_A })).not.toBe(settingsKey({ orgId: COMPANY_B }));
  });
});

describe("company settings tools", () => {
  it("member update_company_settings par 403 paata hai aur DB/KV ko hantha nahi", async () => {
    const { kv, store } = fakeKv();
    const tools = captureTools((server) => registerSettingsTools(server, { tenant: member, kv }));
    // Handler ke andar asli forTenant chalta hai; member par admin check pehle hi rok deta hai.
    const res = await tools.update_company_settings!({ currency: "PKR" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("403");
    expect(store.size).toBe(0);
  });

  it("member get_company_settings cache se parh sakta hai (koi admin nahi chahiye)", async () => {
    const { kv, store } = fakeKv();
    store.set("org:org-a:settings", JSON.stringify({ currency: "PKR", fiscalYearStartMonth: 7, salesThreshold: 1000 }));
    const tools = captureTools((server) => registerSettingsTools(server, { tenant: member, kv }));
    const res = await tools.get_company_settings!({});
    expect(res.isError).toBeFalsy();
    expect(res.structuredContent).toEqual({ currency: "PKR", fiscalYearStartMonth: 7, salesThreshold: 1000 });
  });

  it("admin bina koi field diye update kare to wazeh error milta hai", async () => {
    const { kv } = fakeKv();
    const tools = captureTools((server) => registerSettingsTools(server, { tenant: admin, kv }));
    const res = await tools.update_company_settings!({});
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("Nothing to update");
  });
});
