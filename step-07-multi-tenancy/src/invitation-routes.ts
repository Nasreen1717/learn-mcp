// Step 07: signed-in accept page API for invitations.
// The server sends no email, so acceptance requires a browser session whose
// verified email matches the invitation. The connector's OAuth token is not used here.
import type { createAuth } from "./auth";
import { evaluateInvitation, orgAdapterFor, type OrgAdapter } from "./members";

type Auth = ReturnType<typeof createAuth>;

type InvitationUser = { id: string; email: string; emailVerified: boolean };

type InvitationAdapter = Pick<
  OrgAdapter,
  "findInvitationById" | "findOrganizationById" | "findMemberByOrgId"
>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export async function invitationDetails(
  adapter: InvitationAdapter,
  id: string,
  user: InvitationUser,
  now = new Date(),
): Promise<{ status: number; body: Record<string, unknown> }> {
  const invitation = await adapter.findInvitationById(id);
  const check = evaluateInvitation(invitation, user, now);
  if (!check.ok) return { status: check.status, body: { error: check.error } };

  const organization = await adapter.findOrganizationById(check.invitation.organizationId);
  if (!organization) {
    return { status: 400, body: { error: "The company for this invitation no longer exists." } };
  }
  return {
    status: 200,
    body: {
      invitation: {
        id: check.invitation.id,
        email: check.invitation.email,
        role: check.invitation.role ?? "member",
        expiresAt: new Date(check.invitation.expiresAt).toISOString(),
        organizationName: organization.name,
      },
    },
  };
}

export async function acceptInvitationFor(
  adapter: InvitationAdapter,
  id: string,
  user: InvitationUser,
  accept: () => Promise<unknown>,
  now = new Date(),
): Promise<{ status: number; body: Record<string, unknown> }> {
  const invitation = await adapter.findInvitationById(id);
  const check = evaluateInvitation(invitation, user, now);
  if (!check.ok) return { status: check.status, body: { error: check.error } };

  const organization = await adapter.findOrganizationById(check.invitation.organizationId);
  if (!organization) {
    return { status: 400, body: { error: "The company for this invitation no longer exists." } };
  }
  const existing = await adapter.findMemberByOrgId({
    userId: user.id,
    organizationId: check.invitation.organizationId,
  });
  if (existing) {
    return { status: 409, body: { error: "You are already a member of this company." } };
  }

  try {
    await accept();
  } catch (err) {
    const raw = (err as { statusCode?: unknown }).statusCode;
    const status = raw === 403 ? 403 : 400;
    console.error("acceptInvitation failed", typeof raw === "number" ? raw : "unknown");
    return {
      status,
      body: {
        error:
          status === 403
            ? "You cannot accept this invitation."
            : "Could not accept this invitation. It may have expired or already been used.",
      },
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      organizationId: organization.id,
      organizationName: organization.name,
    },
  };
}

export async function handleInvitationInfo(request: Request, auth: Auth): Promise<Response> {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) return json({ error: "Invitation id is missing." }, 400);

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return json({ error: "Sign in to view this invitation.", signIn: true }, 401);
  }
  const adapter = await orgAdapterFor(auth);
  const result = await invitationDetails(adapter, id, session.user);
  return json(result.body, result.status);
}

export async function handleAcceptInvitation(request: Request, auth: Auth): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }
  const id = typeof (body as { id?: unknown })?.id === "string" ? (body as { id: string }).id : "";
  if (!id) return json({ error: "Invitation id is missing." }, 400);

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return json({ error: "Sign in to accept this invitation.", signIn: true }, 401);
  }
  const adapter = await orgAdapterFor(auth);
  const result = await acceptInvitationFor(adapter, id, session.user, () =>
    auth.api.acceptInvitation({
      headers: request.headers,
      body: { invitationId: id },
    }),
  );
  return json(result.body, result.status);
}
