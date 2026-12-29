import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { requireAdmin } from "./roles";
import type { TenantContext } from "./tenant";

// whoami aur list_company_members. Company hamesha tenant context se aati hai, tool input se kabhi nahi.
export function registerCompanyTools(
  server: McpServer,
  ctx: { tenant: TenantContext; db: D1Database },
) {
  const { tenant, db } = ctx;

  server.registerTool(
    "whoami",
    {
      title: "Who am I",
      description:
        "Return the signed-in user, company, role and tier for this connection. " +
        "Use it to confirm sign-in and which company the connection is bound to.",
      inputSchema: z.object({}),
      outputSchema: z.object({
        userId: z.string(),
        orgId: z.string(),
        role: z.string(),
        tier: z.enum(["shared", "enterprise"]),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => ({
      content: [
        {
          type: "text",
          text: `Signed in as user ${tenant.userId}, company ${tenant.orgId}, role ${tenant.role}, tier ${tenant.tier}`,
        },
      ],
      structuredContent: {
        userId: tenant.userId,
        orgId: tenant.orgId,
        role: tenant.role,
        tier: tenant.tier,
      },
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
      // Role har call par tenant context se (jo har request par D1 se aaya). Tool list se chhupana kaafi nahi.
      const denied = requireAdmin(tenant.role);
      if (denied) return denied;
      // Company hamesha token se aayi orgId hai, tool argument se kabhi nahi.
      const { results } = await db
        .prepare(
          `SELECT u.id AS userId, u.name AS name, u.email AS email, m.role AS role
           FROM member m JOIN "user" u ON u.id = m.userId
           WHERE m.organizationId = ?
           ORDER BY m.createdAt`,
        )
        .bind(tenant.orgId)
        .all<{ userId: string; name: string; email: string; role: string }>();
      const members = results ?? [];
      const text = members.length === 0
        ? "No members found."
        : members.map((m) => `${m.name} <${m.email}> [${m.role}]`).join("\n");
      return { content: [{ type: "text", text }], structuredContent: { members } };
    },
  );
}
