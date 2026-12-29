// Step 07: company members (invite and remove) are admin-only tools.
// Better Auth's organization plugin endpoints expect a browser session, not the
// connector's OAuth token, so these tools use the plugin's database adapter
// inside the caller's tenant context. The caller's admin role is checked fresh
// on every request by resolveTenant; no company or user ID comes from tool input.
import type { McpServer } from "@modelcontextprotocol/server";
import { getOrgAdapter } from "better-auth/plugins/organization";
import { z } from "zod";
import type { createAuth } from "./auth";
import { requireAdmin } from "./roles";
import type { TenantContext } from "./tenant";

type Auth = ReturnType<typeof createAuth>;

export async function orgAdapterFor(auth: Auth) {
  const context = await auth.$context;
  // Better Auth types $context with this app's options, while getOrgAdapter asks
  // for the generic AuthContext. At runtime it is the same context object.
  return getOrgAdapter(context as unknown as Parameters<typeof getOrgAdapter>[0]);
}

export type OrgAdapter = Awaited<ReturnType<typeof orgAdapterFor>>;

export type MembersAdapter = Pick<
  OrgAdapter,
  | "findMemberByEmail"
  | "findPendingInvitation"
  | "createInvitation"
  | "listMembers"
  | "deleteMember"
>;

function fail(message: string) {
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

function rolesOf(role: string): string[] {
  return role.split(",").map((r) => r.trim()).filter(Boolean);
}

function isOwner(role: string): boolean {
  return rolesOf(role).includes("owner");
}

export function acceptUrlFor(baseUrl: string, invitationId: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/accept-invitation?id=${encodeURIComponent(invitationId)}`;
}

export function evaluateInvitation(
  invitation: {
    id: string;
    email: string;
    role: string | null;
    organizationId: string;
    status: string;
    expiresAt: string | Date;
  } | null,
  user: { id: string; email: string; emailVerified: boolean },
  now = new Date(),
):
  | {
      ok: true;
      invitation: {
        id: string;
        email: string;
        role: string | null;
        organizationId: string;
        status: string;
        expiresAt: string | Date;
      };
    }
  | { ok: false; status: 400 | 403 | 404; error: string } {
  if (!invitation) {
    return { ok: false, status: 404, error: "Invitation not found." };
  }
  if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
    return {
      ok: false,
      status: 403,
      error:
        "This invitation was sent to a different email address. " +
        "Sign in with that address at /sign-in and open this link again.",
    };
  }
  if (invitation.status !== "pending") {
    return { ok: false, status: 400, error: "This invitation is no longer pending." };
  }
  if (new Date(invitation.expiresAt).getTime() <= now.getTime()) {
    return { ok: false, status: 400, error: "This invitation has expired." };
  }
  if (!user.emailVerified) {
    return {
      ok: false,
      status: 403,
      error:
        "Your email address is not verified yet. Verify it before accepting an invitation. " +
        "This server sends no email, so ask your admin how your email is verified.",
    };
  }
  return { ok: true, invitation };
}

export function registerMemberTools(
  server: McpServer,
  ctx: {
    tenant: TenantContext;
    baseUrl: string;
    getAdapter: () => Promise<MembersAdapter>;
  },
) {
  const { tenant, baseUrl, getAdapter } = ctx;

  server.registerTool(
    "invite_member",
    {
      title: "Invite a member",
      description:
        "Invite a person by email to the signed-in user's company as a member or admin. " +
        "Admin-only: members get a 403 error. The server sends no email; it returns an " +
        "accept link that only a signed-in user whose verified email matches the invitation " +
        "can use. Owner role cannot be granted through this tool.",
      inputSchema: z.object({
        email: z.email().max(254).describe("Email address of the person to invite"),
        role: z
          .enum(["member", "admin"])
          .optional()
          .describe("Role to grant: member (default) or admin"),
      }),
      outputSchema: z.object({
        invitationId: z.string(),
        email: z.string(),
        role: z.enum(["member", "admin"]),
        expiresAt: z.string(),
        acceptUrl: z.string(),
        emailSent: z.boolean(),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ email, role }) => {
      const denied = requireAdmin(tenant.role, "invite members");
      if (denied) return denied;

      const parsed = z.email().safeParse(email.trim().toLowerCase());
      if (!parsed.success) return fail("Enter a valid email address.");
      const invitedEmail = parsed.data;
      const invitedRole = role ?? "member";
      if (invitedRole !== "member" && invitedRole !== "admin") {
        return fail("Role must be member or admin.");
      }

      try {
        const adapter = await getAdapter();
        const existingMember = await adapter.findMemberByEmail({
          email: invitedEmail,
          organizationId: tenant.orgId,
        });
        if (existingMember) {
          return fail(`${invitedEmail} is already a member of this company.`);
        }

        const pending = await adapter.findPendingInvitation({
          email: invitedEmail,
          organizationId: tenant.orgId,
        });
        if (pending.length > 0) {
          const old = pending[0]!;
          return fail(
            `An invitation for ${invitedEmail} is already pending with role ${old.role ?? "member"}. ` +
              `Share the earlier link: ${acceptUrlFor(baseUrl, old.id)}`,
          );
        }

        const invitation = await adapter.createInvitation({
          invitation: {
            email: invitedEmail,
            role: invitedRole,
            organizationId: tenant.orgId,
            teamIds: [],
          },
          // The plugin adapter only stores inviterId from this user object.
          user: { id: tenant.userId } as Parameters<OrgAdapter["createInvitation"]>[0]["user"],
        });
        const expiresAt = new Date(invitation.expiresAt).toISOString();
        const acceptUrl = acceptUrlFor(baseUrl, invitation.id);
        return {
          content: [
            {
              type: "text",
              text:
                `Invitation created for ${invitedEmail} as ${invitedRole}, expiring ${expiresAt}. ` +
                `No email was sent. Share this accept link with them: ${acceptUrl} ` +
                "They must sign in with a verified email that matches the invitation.",
            },
          ],
          structuredContent: {
            invitationId: invitation.id,
            email: invitedEmail,
            role: invitedRole,
            expiresAt,
            acceptUrl,
            emailSent: false,
          },
        };
      } catch (err) {
        console.error("invite_member failed", (err as { code?: string }).code ?? "unknown");
        return fail("Could not create the invitation right now. Try again in a moment.");
      }
    },
  );

  server.registerTool(
    "remove_member",
    {
      title: "Remove a member",
      description:
        "Remove a person from the signed-in user's company by email. Admin-only: members " +
        "get a 403 error. A removed member loses access on their next call. You cannot " +
        "remove yourself, and only an owner can remove an owner while one owner remains.",
      inputSchema: z.object({
        email: z.email().max(254).describe("Email address of the member to remove"),
      }),
      outputSchema: z.object({ email: z.string(), role: z.string() }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ email }) => {
      const denied = requireAdmin(tenant.role, "remove members");
      if (denied) return denied;

      const parsed = z.email().safeParse(email.trim().toLowerCase());
      if (!parsed.success) return fail("Enter a valid email address.");
      const targetEmail = parsed.data;

      try {
        const adapter = await getAdapter();
        const target = await adapter.findMemberByEmail({
          email: targetEmail,
          organizationId: tenant.orgId,
        });
        if (!target) {
          return fail(`No member with email ${targetEmail} belongs to this company.`);
        }
        if (target.userId === tenant.userId) {
          return fail("You cannot remove yourself. Ask another admin to remove you.");
        }

        if (isOwner(target.role)) {
          if (!isOwner(tenant.role)) {
            return fail("Only a company owner can remove another owner.");
          }
          const { members } = await adapter.listMembers({
            organizationId: tenant.orgId,
            limit: 1000,
            offset: 0,
          });
          const owners = members.filter((m) => isOwner(m.role));
          if (owners.length <= 1) {
            return fail("A company must keep at least one owner.");
          }
        }

        await adapter.deleteMember({
          memberId: target.id,
          organizationId: tenant.orgId,
          userId: target.userId,
        });
        return {
          content: [
            {
              type: "text",
              text:
                `${targetEmail} was removed from the company. ` +
                "Their existing connection will be refused on its next call.",
            },
          ],
          structuredContent: { email: targetEmail, role: target.role },
        };
      } catch (err) {
        console.error("remove_member failed", (err as { code?: string }).code ?? "unknown");
        return fail("Could not remove the member right now. Try again in a moment.");
      }
    },
  );
}
