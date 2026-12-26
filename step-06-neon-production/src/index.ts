import { McpServer } from "@modelcontextprotocol/server";
import type { AuthInfo } from "@modelcontextprotocol/server";
import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "agents/mcp/server";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { createAuth } from "./auth";
import { routeAuth } from "./routes";
import { requireAdmin } from "./roles";
import { registerSalesTools } from "./sales-tools";
import { registerOrderTools } from "./order-tools";
import { forTenant } from "./db";

// Workers mein auth instance har request par naya banta hai. Better Auth andar promises
// yaad rakhta hai, aur Worker doosri request mein purani request ka promise settle nahi hone deta.
function getAuth() {
  return createAuth(env.DB, env.BETTER_AUTH_SECRET, env.BETTER_AUTH_URL);
}

// Har request par naya server banta hai (Worker ki memory mein kuch nahi rakhte).
// context.authInfo wo identity hai jo token verify hone ke baad set hoti hai.
function createServer(context?: { authInfo?: AuthInfo }): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-06", version: "1.0.0" });
  // Identity sirf verified token aur D1 se aati hai, kabhi tool ke argument se nahi.
  const userId = String(context?.authInfo?.extra?.userId ?? "");
  const orgId = String(context?.authInfo?.extra?.orgId ?? "");
  const role = String(context?.authInfo?.extra?.role ?? "");

  // ---------- Tools ----------

  server.registerTool(
    "whoami",
    {
      title: "Who am I",
      description: "Return the id of the signed-in user making this call. Use it to confirm sign-in works.",
      inputSchema: z.object({}),
      outputSchema: z.object({ userId: z.string(), orgId: z.string(), role: z.string() }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => ({
      content: [{ type: "text", text: `Signed in as user ${userId}, company ${orgId}, role ${role}` }],
      structuredContent: { userId, orgId, role },
    }),
  );

  server.registerTool(
    "list_company_members",
    {
      title: "List company members",
      description:
        "List the people in the signed-in user's own company with their roles. Admin-only: " +
        "members get a 403 error. Use it when an admin asks who has access.",
      inputSchema: z.object({}),
      outputSchema: z.object({
        members: z.array(
          z.object({ userId: z.string(), name: z.string(), email: z.string(), role: z.string() }),
        ),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      // Role check har call par, handler ke andar. Tool ko list se chhupana kaafi nahi hota.
      const denied = requireAdmin(role);
      if (denied) return denied;
      // Company hamesha token se aayi orgId hai, tool input se kabhi nahi.
      const { results } = await env.DB
        .prepare(
          `SELECT u.id AS userId, u.name AS name, u.email AS email, m.role AS role
           FROM member m JOIN "user" u ON u.id = m.userId
           WHERE m.organizationId = ?
           ORDER BY m.createdAt`,
        )
        .bind(orgId)
        .all<{ userId: string; name: string; email: string; role: string }>();
      const members = results ?? [];
      const text = members.length === 0
        ? "No members found."
        : members.map((m) => `${m.name} <${m.email}> [${m.role}]`).join("\n");
      return { content: [{ type: "text", text }], structuredContent: { members } };
    },
  );

  // Step 05: sales data par teen read-only tools (Neon). orgId token se aati hai, input se kabhi nahi.
  // Step 06: inki har query bhi forTenant se, yaani company set hone ke baad chalti hai.
  registerSalesTools(server, {
    orgId,
    query: (sql, params) => forTenant({ orgId }, (q) => q(sql, params)),
  });
  // Step 06: orders tools, har query forTenant ke andar.
  registerOrderTools(server, { orgId });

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
          if (!claims.sub) {
            return new Response("Token has no user", { status: 403 });
          }
          const userId = String(claims.sub);

          // Company aur role har request par D1 se, token ke userId se. Tool input se kabhi nahi.
          const lookup = () =>
            env.DB
              .prepare("SELECT organizationId, role FROM member WHERE userId = ? ORDER BY createdAt LIMIT 1")
              .bind(userId)
              .first<{ organizationId: string; role: string }>();

          let membership = await lookup();
          if (!membership) {
            // Purana account (hook se pehle bana): personal company abhi bana do.
            await auth.api.createOrganization({
              body: { name: `Personal (${userId.slice(0, 6)})`, slug: `personal-${userId}`, userId },
            });
            membership = await lookup();
          }
          if (!membership) {
            return new Response("User has no company", { status: 403 });
          }

          const authInfo: AuthInfo = {
            token: "", // asli token tools tak nahi pohanchta
            clientId: String(claims.azp ?? ""),
            scopes: String(claims.scope ?? "").split(" ").filter(Boolean),
            extra: { userId, orgId: membership.organizationId, role: membership.role },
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
