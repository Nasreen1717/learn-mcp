import type { createAuth } from "./auth";
import { handleAcceptInvitation, handleInvitationInfo } from "./invitation-routes";
import { acceptInvitationPage, chooseCompanyPage, consentPage, signInPage, ssoSetupPage } from "./pages";
import { handleSsoRegister } from "./sso-routes";

type Auth = ReturnType<typeof createAuth>;

function html(body: string): Response {
  return new Response(body, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "content-security-policy":
        "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "x-frame-options": "DENY",
      "referrer-policy": "no-referrer",
    },
  });
}

// Auth se judi requests yahan sambhalte hain. Agar request auth ki nahi, to null (baqi kaam index.ts ka).
export async function routeAuth(request: Request, auth: Auth): Promise<Response | null> {
  const { pathname } = new URL(request.url);

  // Better Auth ke apne endpoints aur discovery metadata (/.well-known/...)
  if (pathname.startsWith("/api/auth/") || pathname.startsWith("/.well-known/")) {
    return auth.handler(request);
  }
  if (request.method === "GET" && pathname === "/sign-in") return html(signInPage());
  if (request.method === "GET" && pathname === "/consent") return html(consentPage());
  if (request.method === "GET" && pathname === "/choose-company") return html(chooseCompanyPage());
  if (request.method === "GET" && pathname === "/accept-invitation") return html(acceptInvitationPage());
  if (request.method === "GET" && pathname === "/sso-setup") return html(ssoSetupPage());
  if (request.method === "POST" && pathname === "/api/sso/register") {
    return handleSsoRegister(request, auth);
  }
  if (request.method === "GET" && pathname === "/api/invitation") {
    return handleInvitationInfo(request, auth);
  }
  if (request.method === "POST" && pathname === "/api/invitation/accept") {
    return handleAcceptInvitation(request, auth);
  }
  return null;
}