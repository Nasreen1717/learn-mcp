// Cross-tenant suite: tenant context, switching, removal, resources/prompts
// and tool input surfaces. No secrets or real D1 rows are needed here.
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { routeAuth } from "../../src/routes";
import {
  resolveTenant,
  type TenantContext,
  type TenantLookup,
  type TenantTier,
} from "../../src/tenant";
import { toolsForTenant } from "./helpers";

const SHARED_ORG = "demo";
const DEDICATED_ORG = "enterprise-demo";
const USER = "user-1";
const INTRUDER: TenantContext = {
  orgId: "tenancy-intruder",
  userId: "user-intruder",
  role: "admin",
  tier: "shared",
};

type MemberRow = { userId: string; orgId: string; role: string };

const TIERS: Record<string, TenantTier> = {
  [SHARED_ORG]: "shared",
  [DEDICATED_ORG]: "enterprise",
  "tenancy-intruder": "shared",
};

function lookupFor(rows: MemberRow[]): TenantLookup {
  return {
    membership: async (userId, orgId) => {
      const row = rows.find((r) => r.userId === userId && r.orgId === orgId);
      return row ? { role: row.role } : null;
    },
    tier: async (orgId) => TIERS[orgId] ?? "shared",
  };
}

describe("company switch aur access after removal", () => {
  it("sirf shared company ka member dedicated company ka token claim nahi kar sakta", async () => {
    const lookup = lookupFor([{ userId: USER, orgId: SHARED_ORG, role: "admin" }]);

    const own = await resolveTenant({ sub: USER, orgId: SHARED_ORG }, lookup);
    expect(own.ok).toBe(true);
    if (own.ok) {
      expect(own.tenant.orgId).toBe(SHARED_ORG);
      expect(own.tenant.tier).toBe("shared");
    }

    const switched = await resolveTenant({ sub: USER, orgId: DEDICATED_ORG }, lookup);
    expect(switched.ok).toBe(false);
    if (!switched.ok) {
      expect(switched.status).toBe(403);
      expect(switched.error).toContain("no longer a member");
    }
  });

  it("do companies wala user har company ke liye alag token/context paata hai", async () => {
    const lookup = lookupFor([
      { userId: USER, orgId: SHARED_ORG, role: "admin" },
      { userId: USER, orgId: DEDICATED_ORG, role: "member" },
    ]);

    const shared = await resolveTenant({ sub: USER, orgId: SHARED_ORG }, lookup);
    const dedicated = await resolveTenant({ sub: USER, orgId: DEDICATED_ORG }, lookup);
    expect(shared.ok).toBe(true);
    expect(dedicated.ok).toBe(true);
    if (shared.ok) {
      expect(shared.tenant).toEqual({
        orgId: SHARED_ORG,
        userId: USER,
        role: "admin",
        tier: "shared",
      });
    }
    if (dedicated.ok) {
      expect(dedicated.tenant).toEqual({
        orgId: DEDICATED_ORG,
        userId: USER,
        role: "member",
        tier: "enterprise",
      });
    }
  });

  it("remove hone ke baad purana token agle call par 403 paata hai", async () => {
    const rows: MemberRow[] = [
      { userId: USER, orgId: SHARED_ORG, role: "admin" },
      { userId: USER, orgId: DEDICATED_ORG, role: "admin" },
    ];
    const lookup = lookupFor(rows);
    const tokenForShared = { sub: USER, orgId: SHARED_ORG };

    expect((await resolveTenant(tokenForShared, lookup)).ok).toBe(true);

    // Shared company se remove; doosri company ki membership abhi bhi hai.
    rows.splice(0, 1);
    const removedFromShared = await resolveTenant(tokenForShared, lookup);
    expect(removedFromShared.ok).toBe(false);
    if (!removedFromShared.ok) {
      expect(removedFromShared.status).toBe(403);
      expect(removedFromShared.error).toContain("no longer a member");
    }
    expect((await resolveTenant({ sub: USER, orgId: DEDICATED_ORG }, lookup)).ok).toBe(true);

    // Ab dedicated company se bhi remove.
    rows.splice(0, 1);
    const removedFromDedicated = await resolveTenant({ sub: USER, orgId: DEDICATED_ORG }, lookup);
    expect(removedFromDedicated.ok).toBe(false);
  });
});

describe("tools, resources aur prompts ka cross-tenant darwaza", () => {
  it("koi resource ya prompt register nahi hota aur guessed note/resource URI 404 deta hai", async () => {
    const captured = toolsForTenant(INTRUDER);
    // Fake server records any registerResource/registerPrompt calls; the app
    // registers neither, so there is no resource URI that could leak a tenant.
    expect(captured.resources).toEqual([]);
    expect(captured.prompts).toEqual([]);

    const fakeAuth = {
      handler: async () => new Response("auth"),
    } as never;

    const guessedUris = [
      "/notes/org:enterprise-demo:note-1",
      "/notes/demo/1",
      "/resources/org/enterprise-demo/orders/1",
      "/resources/enterprise-demo/orders/1",
      "/api/notes/enterprise-demo",
    ];
    for (const path of guessedUris) {
      const res = await routeAuth(new Request(`https://example.test${path}`), fakeAuth);
      expect(res, path).toBeNull();
    }
  });

  it("koi bhi tool input company ya user ID nahi leta", () => {
    const captured = toolsForTenant(INTRUDER);
    expect(Object.keys(captured.tools)).toHaveLength(13);

    const forbidden = [
      "orgId",
      "org_id",
      "organizationId",
      "organization_id",
      "companyId",
      "company_id",
      "tenantId",
      "tenant_id",
      "userId",
      "user_id",
    ];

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

    for (const [name, tool] of Object.entries(captured.tools)) {
      const json = z.toJSONSchema(tool.config.inputSchema) as unknown;
      for (const key of keys(json)) {
        expect(forbidden, `${name}.${key}`).not.toContain(key);
      }
    }
  });
});
