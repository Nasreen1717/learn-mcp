import { Client } from "pg";
import { env } from "cloudflare:workers";
import type { Query } from "./sales-tools";
import { TenantRouteError, type TenantTier } from "./tenant";

// Step 07: the tenant router. This is the only file that knows which database a
// company uses. Tools call forTenant and never know their tier or binding name.

type HyperdriveBinding = { connectionString: string };

function makeClient(connectionString: string) {
  const client = new Client({ connectionString });
  client.on("error", (e) => console.error("pg client error", e.message));
  return client;
}

// Pick a Hyperdrive binding by the name stored in the tenants table.
// A binding that is not in this Worker yet fails closed with a clear error.
export function pickBinding(
  bindings: Record<string, unknown>,
  name: string,
): HyperdriveBinding {
  const binding = bindings[name] as { connectionString?: unknown } | undefined;
  if (!binding || typeof binding.connectionString !== "string") {
    throw new TenantRouteError(
      "This company's database is not ready yet. Please try again after the server is updated.",
    );
  }
  return binding as HyperdriveBinding;
}

function bindingFor(name: string): HyperdriveBinding {
  return pickBinding(env as unknown as Record<string, unknown>, name);
}

// The tenants table lives in the shared database. Read the company's route
// inside a transaction with the company set, so RLS shows only its own row.
export async function getTenantRoute(
  orgId: string,
): Promise<{ tier: TenantTier; databaseBinding: string }> {
  if (!orgId) throw new Error("Company missing");
  const client = makeClient(bindingFor("HYPERDRIVE").connectionString);
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [orgId]);
    const res = await client.query(
      "SELECT tier, database_binding FROM tenants WHERE org_id = $1",
      [orgId],
    );
    await client.query("COMMIT");
    const row = res.rows[0] as { tier?: unknown; database_binding?: unknown } | undefined;
    // No row yet: a new company starts on the shared tier.
    if (!row) return { tier: "shared", databaseBinding: "HYPERDRIVE" };
    return {
      tier: row.tier === "enterprise" ? "enterprise" : "shared",
      databaseBinding: String(row.database_binding),
    };
  } catch (e) {
    try {
      await client.query("ROLLBACK");
    } catch {}
    throw e;
  } finally {
    await client.end();
  }
}

// Legacy helper without a tenant context. RLS returns no rows after step 6.
export const query: Query = async (sql, params = []) => {
  const client = makeClient(bindingFor("HYPERDRIVE").connectionString);
  await client.connect();
  try {
    const res = await client.query(sql, params);
    return { rows: res.rows };
  } finally {
    await client.end();
  }
};

// One tool call = one connection = one transaction = one company.
// Shared tier uses the shared Hyperdrive config. Enterprise tier looks up its
// own binding name in the tenants table and uses that dedicated Hyperdrive config.
export async function forTenant<T>(
  ctx: { orgId: string; tier: TenantTier },
  fn: (q: Query) => Promise<T>,
): Promise<T> {
  if (!ctx.orgId) throw new Error("Company missing");

  let connectionString: string;
  if (ctx.tier === "enterprise") {
    const route = await getTenantRoute(ctx.orgId);
    if (route.tier !== "enterprise") {
      throw new TenantRouteError(
        "This company's database route changed. Reconnect and try again.",
      );
    }
    connectionString = bindingFor(route.databaseBinding).connectionString;
  } else {
    connectionString = bindingFor("HYPERDRIVE").connectionString;
  }

  const client = makeClient(connectionString);
  await client.connect();
  try {
    await client.query("BEGIN");
    // true = only for this transaction. A pooled connection keeps no company.
    await client.query("SELECT set_config('app.tenant_id', $1, true)", [ctx.orgId]);
    const q: Query = async (sql, params = []) => {
      const res = await client.query(sql, params);
      return { rows: res.rows };
    };
    const result = await fn(q);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    try {
      await client.query("ROLLBACK");
    } catch {}
    throw e;
  } finally {
    await client.end();
  }
}
