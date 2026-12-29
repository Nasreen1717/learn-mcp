// Step 07 instruction 4: tenant router ke tests (asli dev branches par).
// Shared company "demo" shared database par hai; "enterprise-demo" apni dedicated
// Neon branch par (db/seed.mjs se seed ki hui). Tests ke liye ye seed pehle chalna chahiye.
import { describe, expect, it } from "vitest";
import { forTenant, getTenantRoute, pickBinding } from "../src/db";
import { TenantRouteError, resolveTenant } from "../src/tenant";

describe("pickBinding", () => {
  const shared = { connectionString: "postgres://shared" };
  const enterprise = { connectionString: "postgres://enterprise" };

  it("shared company ka binding HYPERDRIVE hai", () => {
    expect(pickBinding({ HYPERDRIVE: shared }, "HYPERDRIVE")).toBe(shared);
  });

  it("enterprise company ka binding uske naam se milta hai", () => {
    expect(pickBinding({ HYPERDRIVE: shared, HYPERDRIVE_ENTERPRISE: enterprise }, "HYPERDRIVE_ENTERPRISE")).toBe(
      enterprise,
    );
  });

  it("binding deploy nahi hui to fail closed: clear error, shared par fallback nahi", () => {
    expect(() => pickBinding({ HYPERDRIVE: shared }, "HYPERDRIVE_ENTERPRISE")).toThrow(TenantRouteError);
    expect(() => pickBinding({ HYPERDRIVE: shared }, "HYPERDRIVE_ENTERPRISE")).toThrow(/not ready/);
  });
});

describe("tenants table se route", () => {
  it("demo company shared tier par hai", async () => {
    expect(await getTenantRoute("demo")).toEqual({
      tier: "shared",
      databaseBinding: "HYPERDRIVE",
    });
  }, 30_000);

  it("enterprise-demo ka route shared tenants table se aata hai", async () => {
    expect(await getTenantRoute("enterprise-demo")).toEqual({
      tier: "enterprise",
      databaseBinding: "HYPERDRIVE_ENTERPRISE",
    });
  }, 30_000);

  it("nayi company ka koi row nahi to shared tier default hai", async () => {
    expect(await getTenantRoute("brand-new-company")).toEqual({
      tier: "shared",
      databaseBinding: "HYPERDRIVE",
    });
  }, 30_000);

  it("resolveTenant tier tenants table se leta hai", async () => {
    const res = await resolveTenant(
      { sub: "user-1", orgId: "enterprise-demo" },
      {
        membership: async () => ({ role: "admin" }),
        tier: async (orgId) => (await getTenantRoute(orgId)).tier,
      },
    );
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.tenant.tier).toBe("enterprise");
  }, 30_000);
});

describe("forTenant router", () => {
  it("shared company shared database se data padhti hai", async () => {
    const res = await forTenant({ orgId: "demo", tier: "shared" }, (q) =>
      q("SELECT count(*)::int AS n FROM orders"),
    );
    expect(Number(res.rows[0]!.n)).toBeGreaterThan(0);
  }, 30_000);

  it("enterprise company apni dedicated database se data padhti hai", async () => {
    const own = await forTenant({ orgId: "enterprise-demo", tier: "enterprise" }, (q) =>
      q("SELECT count(*)::int AS n FROM orders"),
    );
    expect(Number(own.rows[0]!.n)).toBeGreaterThan(0);

    // Wahi company id shared database mein set karo to kuch nahi milta:
    // data sirf dedicated database mein hai, matlab router ne sahi DB chuna.
    const shared = await forTenant({ orgId: "enterprise-demo", tier: "shared" }, (q) =>
      q("SELECT count(*)::int AS n FROM orders"),
    );
    expect(Number(shared.rows[0]!.n)).toBe(0);
  }, 30_000);

  it("tier aur tenants table mein farq ho to fail closed", async () => {
    await expect(
      forTenant({ orgId: "demo", tier: "enterprise" }, async () => "never"),
    ).rejects.toThrow(/route changed/);
  }, 30_000);

  it("app_connector tenants table badal nahi sakta (sirf SELECT)", async () => {
    await expect(
      forTenant({ orgId: "demo", tier: "shared" }, (q) =>
        q("INSERT INTO tenants (org_id, tier, database_binding) VALUES ('demo', 'enterprise', 'HYPERDRIVE_ENTERPRISE')"),
      ),
    ).rejects.toThrow(/permission denied/);
  }, 30_000);
});
