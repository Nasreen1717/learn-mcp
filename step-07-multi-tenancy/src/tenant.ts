// Step 07: tenant context aur tenant-scoped helpers.
// Company (orgId) sirf verified token ke claim se aati hai, kabhi tool argument se nahi.
import type { AuthInfo } from "@modelcontextprotocol/server";

export type TenantTier = "shared" | "enterprise";

// Company ka database route nahi mila (ya uski binding abhi deploy nahi hui).
// Is ko fail closed rakhte hain: enterprise data kabhi galti se shared DB mein na jaye.
export class TenantRouteError extends Error {}

export type TenantContext = {
  orgId: string;
  userId: string;
  role: string;
  tier: TenantTier;
};

// Background kaam (queue message, Workflow params, task, event) ke saath ye envelope jata hai.
export type TenantEnvelope = {
  orgId: string;
  userId: string;
  requestId: string;
};

export type TenantClaims = {
  sub?: unknown;
  orgId?: unknown;
};

export type TenantLookup = {
  membership: (userId: string, orgId: string) => Promise<{ role: string } | null>;
  tier?: (orgId: string) => Promise<TenantTier>;
};

export type ResolvedTenant =
  | { ok: true; tenant: TenantContext }
  | { ok: false; status: 401 | 403; error: string };

// D1 se user ki current membership aur role. Har request par dobara, taake remove ya demote foran lage.
export async function getMembership(
  db: D1Database,
  userId: string,
  orgId: string,
): Promise<{ role: string } | null> {
  return db
    .prepare("SELECT role FROM member WHERE userId = ? AND organizationId = ? LIMIT 1")
    .bind(userId, orgId)
    .first<{ role: string }>();
}

// Verified token ke claims se ek tenant context banao. Membership na ho to 403.
export async function resolveTenant(claims: TenantClaims, lookup: TenantLookup): Promise<ResolvedTenant> {
  const userId = typeof claims.sub === "string" ? claims.sub : "";
  const orgId = typeof claims.orgId === "string" ? claims.orgId : "";
  if (!userId) return { ok: false, status: 401, error: "Token has no user." };
  if (!orgId) {
    return {
      ok: false,
      status: 403,
      error: "This sign-in is not bound to a company. Reconnect and choose a company.",
    };
  }
  const membership = await lookup.membership(userId, orgId);
  if (!membership) {
    return {
      ok: false,
      status: 403,
      error: "You are no longer a member of this company. Reconnect and choose another company.",
    };
  }
  const tier = lookup.tier ? await lookup.tier(orgId) : "shared";
  return { ok: true, tenant: { orgId, userId, role: membership.role, tier } };
}

// KV key: org:<orgId>:<part>... Do companies ki key kabhi ek jaisi nahi ho sakti.
export function tenantKey(ctx: Pick<TenantContext, "orgId">, ...parts: string[]): string {
  if (!ctx.orgId) throw new Error("Company missing");
  if (parts.length === 0 || parts.some((p) => p.length === 0 || p.includes(":"))) {
    throw new Error("Key parts must be non-empty and contain no ':'");
  }
  return ["org", ctx.orgId, ...parts].join(":");
}

// Durable Object ka naam: org:<orgId>:user:<userId>. Naam server banata hai, tool input se nahi.
export function tenantObjectName(ctx: Pick<TenantContext, "orgId" | "userId">): string {
  if (!ctx.orgId || !ctx.userId) throw new Error("Company and user missing");
  return `org:${ctx.orgId}:user:${ctx.userId}`;
}

// Background kaam ke liye envelope. requestId trace karne ke liye hota hai.
export function tenantEnvelope(
  ctx: Pick<TenantContext, "orgId" | "userId">,
  requestId: string,
): TenantEnvelope {
  if (!ctx.orgId || !ctx.userId || !requestId) throw new Error("Company, user and requestId required");
  return { orgId: ctx.orgId, userId: ctx.userId, requestId };
}

// authInfo.extra se tenant wapas padho (handler ne resolve karke wahan rakha hota hai).
export function tenantFromAuthInfo(authInfo?: AuthInfo): TenantContext {
  const extra = authInfo?.extra ?? {};
  return {
    orgId: String(extra.orgId ?? ""),
    userId: String(extra.userId ?? ""),
    role: String(extra.role ?? ""),
    tier: extra.tier === "enterprise" ? "enterprise" : "shared",
  };
}
