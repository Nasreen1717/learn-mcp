// Step 07: company SSO registration helpers.
// The company comes only from the session's activeOrganizationId; the client
// secret must never be echoed back or logged by our route.
import { describe, expect, it } from "vitest";
import {
  activeOrganizationIdFrom,
  handleSsoRegister,
  parseSsoSetupInput,
  registerSsoForSession,
  type SsoRegisterRequest,
  type SsoRegisterResult,
  type SsoSession,
} from "../src/sso-routes";
import { signInPage } from "../src/pages";

const COMPANY_A = "org-a";
const COMPANY_B = "org-b";
const SECRET = "super-secret-client-value";

const session: SsoSession = {
  user: { id: "user-admin" },
  session: { activeOrganizationId: COMPANY_A },
};

const validBody = {
  providerId: "acme-okta",
  issuer: "https://acme.okta.com/oauth2/default",
  domain: "acme.com",
  clientId: "client-123",
  clientSecret: SECRET,
};

function fakeRegister(result: Partial<SsoRegisterResult> = {}) {
  const calls: SsoRegisterRequest[] = [];
  const register = async (body: SsoRegisterRequest): Promise<SsoRegisterResult> => {
    calls.push(body);
    return {
      providerId: body.providerId,
      issuer: body.issuer,
      domain: body.domain,
      organizationId: body.organizationId,
      redirectURI: `https://learn-mcp-step-07.example.workers.dev/api/auth/sso/callback/${body.providerId}`,
      ...result,
    };
  };
  return { calls, register };
}

describe("activeOrganizationIdFrom", () => {
  it("session se active company leta hai", () => {
    expect(activeOrganizationIdFrom(session)).toBe(COMPANY_A);
  });

  it("missing ya khali active company par null deta hai", () => {
    expect(activeOrganizationIdFrom(null)).toBeNull();
    expect(activeOrganizationIdFrom({ user: { id: "u" }, session: {} })).toBeNull();
    expect(activeOrganizationIdFrom({ user: { id: "u" }, session: { activeOrganizationId: "" } })).toBeNull();
  });
});

describe("parseSsoSetupInput", () => {
  it("provider ID aur domain normalize karta hai", () => {
    const res = parseSsoSetupInput({
      ...validBody,
      providerId: "  Acme-Okta  ",
      domain: "  Acme.COM  ",
      clientId: "  client-123  ",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.providerId).toBe("acme-okta");
      expect(res.data.domain).toBe("acme.com");
      expect(res.data.clientId).toBe("client-123");
      expect(res.data.clientSecret).toBe(SECRET);
    }
  });

  it("localhost http issuer allow karta hai, doosra http nahi", () => {
    expect(parseSsoSetupInput({ ...validBody, issuer: "http://localhost:8080/issuer" }).ok).toBe(true);
    expect(parseSsoSetupInput({ ...validBody, issuer: "http://idp.example.com" }).ok).toBe(false);
  });

  it("ghalat provider ID, domain aur missing secret ko rokta hai", () => {
    expect(parseSsoSetupInput({ ...validBody, providerId: "bad/provider" }).ok).toBe(false);
    expect(parseSsoSetupInput({ ...validBody, providerId: "-bad" }).ok).toBe(false);
    expect(parseSsoSetupInput({ ...validBody, domain: "@acme.com" }).ok).toBe(false);
    expect(parseSsoSetupInput({ ...validBody, domain: "acme" }).ok).toBe(false);
    expect(parseSsoSetupInput({ ...validBody, clientSecret: "" }).ok).toBe(false);
    expect(parseSsoSetupInput({ ...validBody, clientSecret: "   " }).ok).toBe(false);
    expect(parseSsoSetupInput({ ...validBody, issuer: "not-a-url" }).ok).toBe(false);
  });

  it("client ka bheja hua organizationId ignore karta hai", () => {
    const res = parseSsoSetupInput({ ...validBody, organizationId: COMPANY_B });
    expect(res.ok).toBe(true);
    if (res.ok) expect("organizationId" in res.data).toBe(false);
  });
});

describe("registerSsoForSession", () => {
  it("signed-in na ho to 401 aur signIn flag deta hai", async () => {
    const fake = fakeRegister();
    const res = await registerSsoForSession(null, validBody, fake.register);
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ signIn: true });
    expect(fake.calls).toEqual([]);
  });

  it("active company na ho to 400 deta hai aur register nahi karta", async () => {
    const fake = fakeRegister();
    const res = await registerSsoForSession(
      { user: { id: "user-admin" }, session: { activeOrganizationId: null } },
      validBody,
      fake.register,
    );
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("Select a company");
    expect(fake.calls).toEqual([]);
  });

  it("company sirf session se leta hai, client ke organizationId se nahi", async () => {
    const fake = fakeRegister();
    const res = await registerSsoForSession(
      session,
      { ...validBody, organizationId: COMPANY_B, orgId: COMPANY_B },
      fake.register,
    );
    expect(res.status).toBe(200);
    expect(fake.calls).toHaveLength(1);
    const sent = fake.calls[0]!;
    expect(sent.organizationId).toBe(COMPANY_A);
    expect(sent.oidcConfig).toEqual({
      clientId: "client-123",
      clientSecret: SECRET,
      pkce: true,
    });
    expect(res.body).toMatchObject({
      ok: true,
      providerId: "acme-okta",
      domain: "acme.com",
      organizationId: COMPANY_A,
    });
  });

  it("secret aur oidcConfig response mein wapas nahi aate", async () => {
    const fake = fakeRegister({
      redirectURI: "https://example.workers.dev/api/auth/sso/callback/acme-okta",
    });
    const res = await registerSsoForSession(session, validBody, fake.register);
    expect(res.status).toBe(200);
    const text = JSON.stringify(res.body);
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain("oidcConfig");
    expect(text).not.toContain("clientSecret");
    expect(res.body.redirectURI).toBe(
      "https://example.workers.dev/api/auth/sso/callback/acme-okta",
    );
  });

  it("non-admin par Better Auth ki 403 ko saaf message banata hai", async () => {
    const res = await registerSsoForSession(session, validBody, async () => {
      throw { statusCode: 403, body: { message: "You must be an organization owner or admin" } };
    });
    expect(res.status).toBe(403);
    expect(res.body.error).toContain("owner or admin");
  });

  it("duplicate providerId ki 422 message deta hai", async () => {
    const res = await registerSsoForSession(session, validBody, async () => {
      throw {
        statusCode: 422,
        body: { message: "SSO provider with this providerId already exists" },
      };
    });
    expect(res.status).toBe(422);
    expect(res.body.error).toContain("already exists");
  });

  it("error message mein secret ho to usay chhupa deta hai", async () => {
    const res = await registerSsoForSession(session, validBody, async () => {
      throw { statusCode: 400, body: { message: `bad secret ${SECRET}` } };
    });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toContain(SECRET);
    expect(res.body.error).toContain("Check the provider details");
  });

  it("unexpected error par 500 aur generic message deta hai", async () => {
    const res = await registerSsoForSession(session, validBody, async () => {
      throw new Error("D1 down");
    });
    expect(res.status).toBe(500);
    expect(res.body.error).toBe(
      "Could not register the identity provider right now. Check the issuer URL and try again.",
    );
  });

  it("ghalat input par register nahi chalta", async () => {
    const fake = fakeRegister();
    const res = await registerSsoForSession(
      session,
      { ...validBody, domain: "not a domain" },
      fake.register,
    );
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("Email domain");
    expect(fake.calls).toEqual([]);
  });
});

describe("handleSsoRegister route", () => {
  function routeAuth(
    current: SsoSession | null,
    result: SsoRegisterResult = {
      providerId: "acme-okta",
      issuer: validBody.issuer,
      domain: validBody.domain,
      organizationId: COMPANY_A,
      redirectURI:
        "https://learn-mcp-step-07.example.workers.dev/api/auth/sso/callback/acme-okta",
    },
  ) {
    const calls: { headers: Headers; body: SsoRegisterRequest }[] = [];
    const auth = {
      api: {
        getSession: async () => current,
        registerSSOProvider: async (args: { headers: Headers; body: SsoRegisterRequest }) => {
          calls.push(args);
          // Better Auth's raw response includes the secret in oidcConfig.
          return { ...result, oidcConfig: { clientSecret: SECRET } };
        },
      },
    };
    return { auth, calls };
  }

  function post(body: string): Request {
    return new Request("https://learn-mcp-step-07.example.workers.dev/api/sso/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
  }

  it("invalid JSON par 400 deta hai", async () => {
    const fake = routeAuth(session);
    const res = await handleSsoRegister(post("not json"), fake.auth as never);
    expect(res.status).toBe(400);
    expect(fake.calls).toEqual([]);
  });

  it("session ka active company plugin ko deta hai aur secret response se hatata hai", async () => {
    const fake = routeAuth(session);
    const res = await handleSsoRegister(
      post(JSON.stringify({ ...validBody, organizationId: COMPANY_B })),
      fake.auth as never,
    );
    expect(res.status).toBe(200);
    expect(fake.calls[0]!.body.organizationId).toBe(COMPANY_A);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.ok).toBe(true);
    expect(json.redirectURI).toBe(
      "https://learn-mcp-step-07.example.workers.dev/api/auth/sso/callback/acme-okta",
    );
    expect(JSON.stringify(json)).not.toContain(SECRET);
  });

  it("signed-in session na ho to 401 deta hai", async () => {
    const fake = routeAuth(null);
    const res = await handleSsoRegister(post(JSON.stringify(validBody)), fake.auth as never);
    expect(res.status).toBe(401);
    expect(fake.calls).toEqual([]);
  });
});

describe("signInPage company SSO option", () => {
  it("work email form aur Better Auth sign-in/sso endpoint rakhta hai", () => {
    const html = signInPage();
    expect(html).toContain('id="ssoEmail"');
    expect(html).toContain('id="ssoBtn"');
    expect(html).toContain('"/sign-in/sso"');
    expect(html).toContain("callbackURL");
    expect(html).toContain("errorCallbackURL");
    expect(html).toContain("oauth_query");
  });

  it("sirf signed query (sig aur exp) ko oauth_query banata hai", () => {
    const html = signInPage();
    expect(html).toContain('params.get("sig") && params.get("exp")');
    expect(html).toContain("errorCallbackURL: base + \"/sign-in\"");
    expect(html).toContain("/sign-in?done=1");
  });

  it("callback aur error text textContent se dikhata hai", () => {
    const html = signInPage();
    expect(html).not.toContain("innerHTML");
    expect(html).toContain("Company sign-in was cancelled.");
    expect(html).toContain("No company sign-in is set up for this email domain.");
  });
});
