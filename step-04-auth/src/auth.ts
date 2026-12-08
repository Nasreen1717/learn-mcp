import { betterAuth } from "better-auth";
import type { BetterAuthOptions } from "better-auth";
import { jwt, organization } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";
import { cimd } from "@better-auth/cimd";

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
export function createAuth(
  database: BetterAuthOptions["database"],
  secret: string,
  baseURL: string,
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
      organization(), // companies, members, roles
      mcp({
        loginPage: "/sign-in",
        consentPage: "/consent",
        resource: `${baseURL}/mcp`,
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