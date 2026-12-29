// Step 07: member tools (invite_member, remove_member) and signed-in accept page helpers.
// Asli D1/Neon nahi, nakli adapter aur fake members.
import { describe, expect, it } from "vitest";
import type { McpServer } from "@modelcontextprotocol/server";
import { evaluateInvitation, registerMemberTools, type MembersAdapter } from "../src/members";
import { acceptInvitationFor, invitationDetails } from "../src/invitation-routes";
import { resolveTenant, type TenantContext } from "../src/tenant";

const COMPANY_A = "org-a";
const COMPANY_B = "org-b";
const ADMIN = "user-admin";
const MEMBER = "user-member";
const OWNER = "user-owner";

type FakeMember = {
  id: string;
  organizationId: string;
  userId: string;
  role: string;
  user: { email: string; name: string };
};

type FakeInvitation = {
  id: string;
  organizationId: string;
  email: string;
  role: string | null;
  status: string;
  expiresAt: Date;
  inviterId: string;
};

function fakeOrg(options: { members?: FakeMember[]; invitations?: FakeInvitation[] } = {}) {
  const members: FakeMember[] = options.members ?? [
    { id: "m-admin", organizationId: COMPANY_A, userId: ADMIN, role: "admin", user: { email: "admin@example.com", name: "Admin" } },
    { id: "m-member", organizationId: COMPANY_A, userId: MEMBER, role: "member", user: { email: "member@example.com", name: "Member" } },
  ];
  const invitations: FakeInvitation[] = options.invitations ?? [];
  const calls: { method: string; args: unknown }[] = [];
  const adapter = {
    findMemberByEmail: async (data: { email: string; organizationId: string }) => {
      calls.push({ method: "findMemberByEmail", args: data });
      return (
        members.find(
          (m) => m.organizationId === data.organizationId && m.user.email.toLowerCase() === data.email.toLowerCase(),
        ) ?? null
      );
    },
    findPendingInvitation: async (data: { email: string; organizationId: string }) => {
      calls.push({ method: "findPendingInvitation", args: data });
      return invitations.filter(
        (i) =>
          i.organizationId === data.organizationId &&
          i.email.toLowerCase() === data.email.toLowerCase() &&
          i.status === "pending",
      );
    },
    createInvitation: async (data: {
      invitation: { email: string; role: string; organizationId: string; teamIds: string[] };
      user: { id: string };
    }) => {
      calls.push({ method: "createInvitation", args: data });
      const inv: FakeInvitation = {
        id: "inv-1",
        organizationId: data.invitation.organizationId,
        email: data.invitation.email,
        role: data.invitation.role,
        status: "pending",
        expiresAt: new Date("2027-01-02T00:00:00.000Z"),
        inviterId: data.user.id,
      };
      invitations.push(inv);
      return inv;
    },
    listMembers: async (data: { organizationId: string }) => {
      calls.push({ method: "listMembers", args: data });
      const list = members.filter((m) => m.organizationId === data.organizationId);
      return { members: list, total: list.length };
    },
    deleteMember: async (data: { memberId: string; organizationId: string; userId?: string }) => {
      calls.push({ method: "deleteMember", args: data });
      const at = members.findIndex((m) => m.id === data.memberId);
      if (at < 0) return null;
      return members.splice(at, 1)[0];
    },
  } as unknown as MembersAdapter;
  return { adapter, calls, members, invitations };
}

type ToolEntry = { config: any; handler: (args: any) => Promise<any> };

function captureTools(register: (server: McpServer) => void): Record<string, ToolEntry> {
  const tools: Record<string, ToolEntry> = {};
  const fake = {
    registerTool: (name: string, config: unknown, handler: (args: any) => Promise<any>) => {
      tools[name] = { config, handler };
    },
  };
  register(fake as unknown as McpServer);
  return tools;
}

const BASE_URL = "https://learn-mcp-step-07.example.workers.dev";

function toolsFor(tenant: TenantContext, adapter: MembersAdapter) {
  return captureTools((server) =>
    registerMemberTools(server, { tenant, baseUrl: BASE_URL, getAdapter: async () => adapter }),
  );
}

const adminTenant: TenantContext = { orgId: COMPANY_A, userId: ADMIN, role: "admin", tier: "shared" };
const memberTenant: TenantContext = { orgId: COMPANY_A, userId: MEMBER, role: "member", tier: "shared" };
const ownerTenant: TenantContext = { orgId: COMPANY_A, userId: OWNER, role: "owner", tier: "shared" };

describe("invite_member", () => {
  it("member ko 403 milta hai aur adapter ko hantha hi nahi", async () => {
    const fake = fakeOrg();
    const tools = toolsFor(memberTenant, fake.adapter);
    const res = await tools.invite_member!.handler({ email: "new@example.com" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("403");
    expect(fake.calls).toEqual([]);
  });

  it("admin invitation banata hai, company token se leta hai aur accept link deta hai", async () => {
    const fake = fakeOrg();
    const tools = toolsFor(adminTenant, fake.adapter);
    const res = await tools.invite_member!.handler({
      email: "  New.Person@Example.com ",
      orgId: COMPANY_B,
      userId: "someone-else",
    });
    expect(res.isError).toBeFalsy();
    expect(res.structuredContent).toEqual({
      invitationId: "inv-1",
      email: "new.person@example.com",
      role: "member",
      expiresAt: "2027-01-02T00:00:00.000Z",
      acceptUrl: `${BASE_URL}/accept-invitation?id=inv-1`,
      emailSent: false,
    });
    expect(res.content[0].text).toContain("No email was sent");
    const created = fake.calls.find((c) => c.method === "createInvitation")!.args as {
      invitation: { organizationId: string; email: string; role: string };
      user: { id: string };
    };
    expect(created.invitation.organizationId).toBe(COMPANY_A);
    expect(created.invitation.email).toBe("new.person@example.com");
    expect(created.invitation.role).toBe("member");
    expect(created.user.id).toBe(ADMIN);
  });

  it("admin role bhi invite kar sakta hai", async () => {
    const fake = fakeOrg();
    const tools = toolsFor(adminTenant, fake.adapter);
    const res = await tools.invite_member!.handler({ email: "lead@example.com", role: "admin" });
    expect(res.isError).toBeFalsy();
    expect(res.structuredContent.role).toBe("admin");
  });

  it("invalid email par wazeh error aata hai", async () => {
    const fake = fakeOrg();
    const tools = toolsFor(adminTenant, fake.adapter);
    const res = await tools.invite_member!.handler({ email: "not-an-email" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("valid email");
    expect(fake.calls).toEqual([]);
  });

  it("pehle se member ko dobara invite nahi karta", async () => {
    const fake = fakeOrg();
    const tools = toolsFor(adminTenant, fake.adapter);
    const res = await tools.invite_member!.handler({ email: "member@example.com" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("already a member");
    expect(fake.calls.some((c) => c.method === "createInvitation")).toBe(false);
  });

  it("pending invitation ho to naya nahi banata aur purana link deta hai", async () => {
    const fake = fakeOrg({
      invitations: [
        {
          id: "inv-old",
          organizationId: COMPANY_A,
          email: "new@example.com",
          role: "member",
          status: "pending",
          expiresAt: new Date("2027-01-02T00:00:00.000Z"),
          inviterId: ADMIN,
        },
      ],
    });
    const tools = toolsFor(adminTenant, fake.adapter);
    const res = await tools.invite_member!.handler({ email: "new@example.com" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain(`${BASE_URL}/accept-invitation?id=inv-old`);
    expect(fake.calls.some((c) => c.method === "createInvitation")).toBe(false);
  });

  it("adapter fail ho to generic recoverable error aata hai", async () => {
    const fake = fakeOrg();
    const failing = {
      ...fake.adapter,
      createInvitation: async () => {
        throw new Error("D1 down");
      },
    } as unknown as MembersAdapter;
    const tools = toolsFor(adminTenant, failing);
    const res = await tools.invite_member!.handler({ email: "new@example.com" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("Could not create the invitation");
  });
});

describe("remove_member", () => {
  it("member ko 403 milta hai aur adapter ko hantha hi nahi", async () => {
    const fake = fakeOrg();
    const tools = toolsFor(memberTenant, fake.adapter);
    const res = await tools.remove_member!.handler({ email: "member@example.com" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("403");
    expect(fake.calls).toEqual([]);
  });

  it("admin member ko hatata hai, company token se aati hai, aur agla call refuse hota hai", async () => {
    const fake = fakeOrg();
    const tools = toolsFor(adminTenant, fake.adapter);
    const res = await tools.remove_member!.handler({
      email: "  Member@Example.com ",
      orgId: COMPANY_B,
      userId: "someone-else",
    });
    expect(res.isError).toBeFalsy();
    expect(res.structuredContent).toEqual({ email: "member@example.com", role: "member" });
    const removed = fake.calls.find((c) => c.method === "deleteMember")!.args;
    expect(removed).toEqual({
      memberId: "m-member",
      organizationId: COMPANY_A,
      userId: MEMBER,
    });
    expect(fake.members.some((m) => m.userId === MEMBER)).toBe(false);

    // Agle call par membership DB se check hoti hai, is liye removed member ko 403 milta hai.
    const next = await resolveTenant(
      { sub: MEMBER, orgId: COMPANY_A },
      {
        membership: async (userId, orgId) => {
          const row = fake.members.find((m) => m.userId === userId && m.organizationId === orgId);
          return row ? { role: row.role } : null;
        },
      },
    );
    expect(next.ok).toBe(false);
    if (!next.ok) {
      expect(next.status).toBe(403);
      expect(next.error).toContain("no longer a member");
    }
  });

  it("khud ko remove nahi kar sakta", async () => {
    const fake = fakeOrg({
      members: [
        { id: "m-admin", organizationId: COMPANY_A, userId: ADMIN, role: "admin", user: { email: "admin@example.com", name: "Admin" } },
      ],
    });
    const tools = toolsFor(adminTenant, fake.adapter);
    const res = await tools.remove_member!.handler({ email: "admin@example.com" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("cannot remove yourself");
    expect(fake.calls.some((c) => c.method === "deleteMember")).toBe(false);
  });

  it("admin doosre owner ko remove nahi kar sakta", async () => {
    const fake = fakeOrg({
      members: [
        { id: "m-admin", organizationId: COMPANY_A, userId: ADMIN, role: "admin", user: { email: "admin@example.com", name: "Admin" } },
        { id: "m-owner", organizationId: COMPANY_A, userId: OWNER, role: "owner", user: { email: "owner@example.com", name: "Owner" } },
      ],
    });
    const tools = toolsFor(adminTenant, fake.adapter);
    const res = await tools.remove_member!.handler({ email: "owner@example.com" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("Only a company owner");
    expect(fake.calls.some((c) => c.method === "deleteMember")).toBe(false);
  });

  it("owner doosre owner ko remove kar sakta hai", async () => {
    const fake = fakeOrg({
      members: [
        { id: "m-owner1", organizationId: COMPANY_A, userId: OWNER, role: "owner", user: { email: "owner@example.com", name: "Owner" } },
        { id: "m-owner2", organizationId: COMPANY_A, userId: "user-owner-2", role: "owner", user: { email: "owner2@example.com", name: "Owner 2" } },
      ],
    });
    const tools = toolsFor(ownerTenant, fake.adapter);
    const res = await tools.remove_member!.handler({ email: "owner2@example.com" });
    expect(res.isError).toBeFalsy();
    expect(fake.calls.some((c) => c.method === "listMembers")).toBe(true);
    expect(fake.calls.some((c) => c.method === "deleteMember")).toBe(true);
  });

  it("company mein na hone wale email par wazeh error aata hai", async () => {
    const fake = fakeOrg();
    const tools = toolsFor(adminTenant, fake.adapter);
    const res = await tools.remove_member!.handler({ email: "other@example.com" });
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toContain("No member with email");
    expect(fake.calls.some((c) => c.method === "deleteMember")).toBe(false);
  });

  it("destructive annotation set hai", () => {
    const fake = fakeOrg();
    const tools = toolsFor(adminTenant, fake.adapter);
    expect(tools.remove_member!.config.annotations.destructiveHint).toBe(true);
    expect(tools.invite_member!.config.annotations.destructiveHint).toBe(false);
    expect(tools.invite_member!.config.annotations.readOnlyHint).toBe(false);
  });
});

const invitation = (over: Partial<FakeInvitation> = {}): FakeInvitation => ({
  id: "inv-1",
  organizationId: COMPANY_A,
  email: "invitee@example.com",
  role: "member",
  status: "pending",
  expiresAt: new Date("2027-01-02T00:00:00.000Z"),
  inviterId: ADMIN,
  ...over,
});

const verifiedUser = { id: MEMBER, email: "invitee@example.com", emailVerified: true };
const now = new Date("2027-01-01T00:00:00.000Z");

describe("evaluateInvitation: sirf verified matching email accept kar sakta hai", () => {
  it("valid pending invitation matching verified email accept hoti hai", () => {
    const res = evaluateInvitation(invitation(), verifiedUser, now);
    expect(res.ok).toBe(true);
  });

  it("invitation na mile to 404", () => {
    const res = evaluateInvitation(null, verifiedUser, now);
    expect(res).toMatchObject({ ok: false, status: 404 });
  });

  it("doosra email ho to 403, chahe verified ho", () => {
    const res = evaluateInvitation(invitation(), { ...verifiedUser, email: "other@example.com" }, now);
    expect(res).toMatchObject({ ok: false, status: 403 });
  });

  it("email verified na ho to 403, chahe email match kare", () => {
    const res = evaluateInvitation(invitation(), { ...verifiedUser, emailVerified: false }, now);
    expect(res).toMatchObject({ ok: false, status: 403 });
    if (!res.ok) expect(res.error).toContain("not verified");
  });

  it("expired invitation 400 deti hai", () => {
    const res = evaluateInvitation(invitation({ expiresAt: new Date("2026-12-31T23:59:59.000Z") }), verifiedUser, now);
    expect(res).toMatchObject({ ok: false, status: 400 });
    if (!res.ok) expect(res.error).toContain("expired");
  });

  it("accepted ya canceled invitation 400 deti hai", () => {
    for (const status of ["accepted", "canceled", "rejected"]) {
      const res = evaluateInvitation(invitation({ status }), verifiedUser, now);
      expect(res, status).toMatchObject({ ok: false, status: 400 });
    }
  });
});

describe("signed-in accept page helpers", () => {
  function pageAdapter(over: {
    invitation?: FakeInvitation | null;
    organization?: { id: string; name: string } | null;
    member?: { id: string } | null;
  } = {}) {
    const invitationRow = over.invitation === undefined ? invitation() : over.invitation;
    const orgRow = over.organization === undefined ? { id: COMPANY_A, name: "Acme" } : over.organization;
    const memberRow = over.member ?? null;
    const adapter = {
      findInvitationById: async (id: string) => (invitationRow && invitationRow.id === id ? invitationRow : null),
      findOrganizationById: async (id: string) => (orgRow && orgRow.id === id ? orgRow : null),
      findMemberByOrgId: async () => memberRow,
    } as unknown as Parameters<typeof invitationDetails>[0];
    return adapter;
  }

  it("invitation details company ka naam, role aur expiry deti hain", async () => {
    const res = await invitationDetails(pageAdapter(), "inv-1", verifiedUser, now);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      invitation: {
        id: "inv-1",
        email: "invitee@example.com",
        role: "member",
        expiresAt: "2027-01-02T00:00:00.000Z",
        organizationName: "Acme",
      },
    });
  });

  it("unverified ya galat email ko details nahi milti", async () => {
    const unverified = await invitationDetails(
      pageAdapter(),
      "inv-1",
      { ...verifiedUser, emailVerified: false },
      now,
    );
    expect(unverified.status).toBe(403);
    const wrongEmail = await invitationDetails(
      pageAdapter(),
      "inv-1",
      { ...verifiedUser, email: "other@example.com" },
      now,
    );
    expect(wrongEmail.status).toBe(403);
  });

  it("missing, expired ya accepted invitation par details nahi milti", async () => {
    expect((await invitationDetails(pageAdapter({ invitation: null }), "inv-1", verifiedUser, now)).status).toBe(404);
    const expired = invitation({ expiresAt: new Date("2026-12-31T00:00:00.000Z") });
    expect((await invitationDetails(pageAdapter({ invitation: expired }), "inv-1", verifiedUser, now)).status).toBe(400);
    const accepted = invitation({ status: "accepted" });
    expect((await invitationDetails(pageAdapter({ invitation: accepted }), "inv-1", verifiedUser, now)).status).toBe(400);
  });

  it("company na mile to 400", async () => {
    const res = await invitationDetails(pageAdapter({ organization: null }), "inv-1", verifiedUser, now);
    expect(res.status).toBe(400);
  });

  it("accept valid invitation par plugin ka accept chalata hai aur orgId wapas deta hai", async () => {
    let accepted = 0;
    const res = await acceptInvitationFor(pageAdapter(), "inv-1", verifiedUser, async () => {
      accepted += 1;
    }, now);
    expect(accepted).toBe(1);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, organizationId: COMPANY_A, organizationName: "Acme" });
  });

  it("unverified email par plugin ka accept nahi chalta", async () => {
    let accepted = 0;
    const res = await acceptInvitationFor(
      pageAdapter(),
      "inv-1",
      { ...verifiedUser, emailVerified: false },
      async () => {
        accepted += 1;
      },
      now,
    );
    expect(res.status).toBe(403);
    expect(accepted).toBe(0);
  });

  it("pehle se member ho to 409 aur accept nahi chalta", async () => {
    let accepted = 0;
    const res = await acceptInvitationFor(
      pageAdapter({ member: { id: "m-existing" } }),
      "inv-1",
      verifiedUser,
      async () => {
        accepted += 1;
      },
      now,
    );
    expect(res.status).toBe(409);
    expect(res.body.error).toContain("already a member");
    expect(accepted).toBe(0);
  });

  it("plugin accept reject kare to friendly error aata hai", async () => {
    const res = await acceptInvitationFor(
      pageAdapter(),
      "inv-1",
      verifiedUser,
      async () => {
        throw { statusCode: 403 };
      },
      now,
    );
    expect(res.status).toBe(403);
    expect(res.body.error).toContain("cannot accept");
  });
});
