import { betterAuth } from "better-auth";
import type { BetterAuthOptions } from "better-auth";
import { jwt, organization } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";
import { cimd } from "@better-auth/cimd";
import { sso } from "@better-auth/sso";

// Claude/ChatGPT apna "client ID" ek URL par document ki shakal mein rakhte hain (CIMD).
// Ye fetcher wo document laata hai. Redirect kabhi follow nahi karta, 304 guzarta hai.
async function fetchClientMetadataResource(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const url = new URL(input instanceof Request ? input.url : input.toString());
  if (url.protocol !== "https:") {
    throw new Error("Client metadata URL must use https");
  }
  const res = await fetch(url, {
    ...init,
    method: init?.method ?? "GET",
    redirect: "manual",
  });
  if ([301, 302, 303, 307, 308].includes(res.status)) {
    throw new Error(`Client metadata fetch refused a redirect (${res.status})`);
  }
  return res;
}

// Auth ka poora setup. database = D1 (env.DB), secret aur baseURL .dev.vars se aayenge.
// findMembership optional hai: auth-cli (sirf SQL banane ke liye) ke paas D1 nahi hota.
export function createAuth(
  database: BetterAuthOptions["database"],
  secret: string,
  baseURL: string,
  findMembership?: (userId: string, orgId: string) => Promise<{ role: string } | null>,
) {
  // Sirf localhost par purana DCR tareeqa on, taake MCP Inspector se test ho sake.
  const isLocal = baseURL.startsWith("http://localhost");

  // Hook ko auth.api chahiye, lekin auth abhi bana nahi. Is liye pehle khali variable,
  // betterAuth() ke baad usay bhar denge. Hook baad mein chalta hai, tab tak bhara hoga.
  let authApi: any;

  const auth = betterAuth({
    database,
    secret,
    baseURL,
    emailAndPassword: { enabled: true },
    disabledPaths: ["/token"],
    databaseHooks: {
      user: {
        create: {
          // Naya user ban gaya, ab uski personal company banao.
          // Banane wala company ka owner hota hai.
          after: async (user) => {
            await authApi.createOrganization({
              body: {
                name: `${user.name || user.email} (personal)`,
                slug: `personal-${user.id}`,
                userId: user.id,
              },
            });
          },
        },
      },
    },
    plugins: [
      jwt({ disableSettingJwtHeader: true }),
      // Companies, members, roles. Invitations only count when the signed-in user's
      // verified email matches the invitation email (the server sends no email).
      organization({ requireEmailVerificationOnInvitation: true }),
      // Step 07: per-company SSO. A company admin links its OIDC provider to
      // the active company; staff who sign in through it become members.
      sso({ organizationProvisioning: { defaultRole: "member" } }),
      mcp({
        loginPage: "/sign-in",
        consentPage: "/consent",
        resource: `${baseURL}/mcp`,
        // Har nayi connection par company chuno. Chuni hui company consent/authorization ke
        // referenceId mein jati hai, aur wahan se token ke orgId claim mein. Token apni zindagi
        // bhar ek hi company ke liye rehta hai.
        postLogin: {
          page: "/choose-company",
          shouldRedirect: async ({ user, session, isContinuation }) => {
            if (!isContinuation) return true;
            const orgId = (session as { activeOrganizationId?: string | null }).activeOrganizationId;
            if (typeof orgId !== "string" || !orgId) return true;
            if (!findMembership) return false;
            return !(await findMembership(user.id, orgId));
          },
          consentReferenceId: ({ session }) => {
            const orgId = (session as { activeOrganizationId?: string | null }).activeOrganizationId;
            return typeof orgId === "string" && orgId ? orgId : undefined;
          },
        },
        customAccessTokenClaims: ({ referenceId }) => (referenceId ? { orgId: referenceId } : {}),
        ...(isLocal
          ? {
              allowDynamicClientRegistration: true,
              allowUnauthenticatedClientRegistration: true,
              clientRegistrationDefaultApplicationType: "infer" as const,
            }
          : {}),
      }),
      cimd({
        fetchClientMetadataResource,
        metadataProfile: "mcp-2026-07-28",
      }),
    ],
  });

  authApi = auth.api;
  return auth;
}