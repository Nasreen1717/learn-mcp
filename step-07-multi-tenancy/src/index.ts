import { McpServer } from "@modelcontextprotocol/server";
import type { AuthInfo } from "@modelcontextprotocol/server";
import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "agents/mcp/server";
import { env } from "cloudflare:workers";
import { createAuth } from "./auth";
import { routeAuth } from "./routes";
import { registerCompanyTools } from "./company-tools";
import { orgAdapterFor, registerMemberTools } from "./members";
import { registerSettingsTools } from "./settings";
import { registerSalesTools } from "./sales-tools";
import { registerOrderTools } from "./order-tools";
import { forTenant, getTenantRoute } from "./db";
import { getMembership, resolveTenant, tenantFromAuthInfo } from "./tenant";

// Workers mein auth instance har request par naya banta hai. Better Auth andar promises
// yaad rakhta hai, aur Worker doosri request mein purani request ka promise settle nahi hone deta.
function getAuth() {
  return createAuth(env.DB, env.BETTER_AUTH_SECRET, env.BETTER_AUTH_URL, (userId, orgId) =>
    getMembership(env.DB, userId, orgId),
  );
}

// Har request par naya server banta hai (Worker ki memory mein kuch nahi rakhte).
// context.authInfo wo tenant context hai jo token verify hone ke baad set hoti hai.
function createServer(context?: { authInfo?: AuthInfo }): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-07", version: "1.0.0" });
  // Tenant context sirf verified token aur D1 se aati hai, kabhi tool ke argument se nahi.
  const tenant = tenantFromAuthInfo(context?.authInfo);
  const { orgId } = tenant;

  // ---------- Tools ----------
  registerCompanyTools(server, { tenant, db: env.DB });
  // Step 07: company settings, Neon (RLS) + Workers KV cache.
  registerSettingsTools(server, { tenant, kv: env.COMPANY_SETTINGS });
  // Step 07: admin-only invite_member and remove_member through Better Auth's
  // organization adapter. The adapter is created only when a member tool runs.
  registerMemberTools(server, {
    tenant,
    baseUrl: env.BETTER_AUTH_URL,
    getAdapter: () => orgAdapterFor(getAuth()),
  });

  // Step 05: sales data par teen read-only tools (Neon). orgId token se aati hai, input se kabhi nahi.
  // Step 06: inki har query bhi forTenant se, yaani company set hone ke baad chalti hai.
  registerSalesTools(server, {
    orgId,
    query: (sql, params) => forTenant(tenant, (q) => q(sql, params)),
  });
  // Step 06: order tools, har query forTenant (tenant router) ke andar.
  registerOrderTools(server, { orgId, tier: tenant.tier });

  return server;
}

// Ek hi handler. Isay sirf token verify hone ke baad .fetch se chalate hain.
const handler = createMcpHandler(createServer);

export default {
  async fetch(request, _env, _ctx) {
    const auth = getAuth();

    // Sign-in, consent, OAuth endpoints aur discovery pehle.
    const authResponse = await routeAuth(request, auth);
    if (authResponse) return authResponse;

    const { pathname } = new URL(request.url);
    if (pathname === "/mcp") {
      if (request.method !== "POST") {
        return new Response("Method Not Allowed", { status: 405, headers: { allow: "POST" } });
      }
      // Token na ho ya ghalat ho to requireMcpAuth khud 401 aur discovery info deta hai.
      const protectedMcp = requireMcpAuth(
        auth,
        async (req, claims) => {
          // Company verified token ke orgId claim se aati hai. Membership aur role D1 se har
          // request par dobara check hote hain, taake removed member ya demoted admin foran ruk jaye.
          // Tier tenants table se aata hai (shared ya enterprise); router usi hisaab se DB chunta hai.
          let resolved;
          try {
            resolved = await resolveTenant(claims, {
              membership: (userId, orgId) => getMembership(env.DB, userId, orgId),
              tier: async (orgId) => (await getTenantRoute(orgId)).tier,
            });
          } catch (err) {
            console.error("resolveTenant failed", (err as { code?: string }).code ?? "unknown");
            return new Response("Could not check your company right now. Try again in a moment.", {
              status: 503,
              headers: { "content-type": "text/plain; charset=utf-8" },
            });
          }
          if (!resolved.ok) {
            return new Response(resolved.error, {
              status: resolved.status,
              headers: { "content-type": "text/plain; charset=utf-8" },
            });
          }

          const authInfo: AuthInfo = {
            token: "", // asli token tools tak nahi pohanchta
            clientId: String(claims.azp ?? ""),
            scopes: String(claims.scope ?? "").split(" ").filter(Boolean),
            extra: { ...resolved.tenant },
          };
          return handler.fetch(req, { authInfo });
        },
        { resource: `${env.BETTER_AUTH_URL}/mcp` }, // mcp({ resource }) se match karna zaroori
      );
      return protectedMcp(request);
    }

    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
