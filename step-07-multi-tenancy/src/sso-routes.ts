// Step 07 (optional): signed-in admin registration of a company's OIDC provider.
// The company comes only from the server-side session's activeOrganizationId,
// never from the request body. The client secret is passed straight to Better
// Auth and is never returned, logged or stored anywhere else by this server.
import { z } from "zod";
import type { createAuth } from "./auth";

type Auth = ReturnType<typeof createAuth>;

export type SsoSession = {
  user: { id: string };
  session: { activeOrganizationId?: string | null };
};

export type SsoSetupInput = {
  providerId: string;
  issuer: string;
  domain: string;
  clientId: string;
  clientSecret: string;
};

export type SsoRegisterRequest = {
  providerId: string;
  issuer: string;
  domain: string;
  organizationId: string;
  oidcConfig: {
    clientId: string;
    clientSecret: string;
    pkce: boolean;
  };
};

export type SsoRegisterResult = {
  providerId: string;
  issuer: string;
  domain: string;
  organizationId?: string | null;
  redirectURI: string;
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function allowedIssuer(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash) return false;
    if (url.protocol === "https:") return true;
    return (
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]")
    );
  } catch {
    return false;
  }
}

const setupInputSchema = z.object({
  providerId: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Provider ID is required.")
    .max(64, "Provider ID must be 64 characters or fewer.")
    .regex(
      /^[a-z0-9][a-z0-9_-]*$/,
      "Provider ID must start with a letter or number and use only lowercase letters, numbers, hyphens or underscores.",
    ),
  issuer: z
    .string()
    .trim()
    .max(2048, "Issuer URL is too long.")
    .refine(
      allowedIssuer,
      "Issuer URL must be an https URL (http is allowed only for localhost), without query or fragment.",
    ),
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .max(253, "Email domain is too long.")
    .regex(
      /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
      "Email domain must look like example.com, without @ or a path.",
    ),
  clientId: z
    .string()
    .trim()
    .min(1, "Client ID is required.")
    .max(512, "Client ID is too long."),
  clientSecret: z
    .string()
    .min(1, "Client secret is required.")
    .max(2048, "Client secret is too long.")
    .refine((value) => value.trim().length > 0, "Client secret is required."),
});

export function parseSsoSetupInput(
  raw: unknown,
): { ok: true; data: SsoSetupInput } | { ok: false; error: string } {
  const parsed = setupInputSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the provider details." };
  }
  return { ok: true, data: parsed.data };
}

export function activeOrganizationIdFrom(session: SsoSession | null): string | null {
  const orgId = session?.session.activeOrganizationId;
  return typeof orgId === "string" && orgId ? orgId : null;
}

function errorStatus(err: unknown): number {
  const raw =
    (err as { statusCode?: unknown }).statusCode ?? (err as { status?: unknown }).status;
  return typeof raw === "number" && raw >= 400 && raw <= 599 ? raw : 500;
}

function errorCode(err: unknown): string {
  const raw =
    (err as { body?: { code?: unknown } }).body?.code ?? (err as { code?: unknown }).code;
  return typeof raw === "string" ? raw.slice(0, 80) : "unknown";
}

function friendlyError(err: unknown, status: number, secret: string): string {
  const raw =
    (err as { body?: { message?: unknown } }).body?.message ??
    (err as { message?: unknown }).message;
  const message =
    typeof raw === "string" && raw.length > 0 && raw.length <= 300 && !raw.includes(secret)
      ? raw
      : null;

  if (status === 401) return "Sign in again, then retry.";
  if (status === 403) {
    return "Only a company owner or admin can register an identity provider for this company.";
  }
  if (status === 400 || status === 422) {
    return message ?? "Check the provider details and try again.";
  }
  return "Could not register the identity provider right now. Check the issuer URL and try again.";
}

export async function registerSsoForSession(
  session: SsoSession | null,
  rawBody: unknown,
  register: (body: SsoRegisterRequest) => Promise<SsoRegisterResult>,
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!session) {
    return { status: 401, body: { error: "Sign in to set up single sign-on.", signIn: true } };
  }
  const orgId = activeOrganizationIdFrom(session);
  if (!orgId) {
    return {
      status: 400,
      body: { error: "Select a company first, then register its identity provider." },
    };
  }
  const parsed = parseSsoSetupInput(rawBody);
  if (!parsed.ok) return { status: 400, body: { error: parsed.error } };

  const input = parsed.data;
  try {
    const result = await register({
      providerId: input.providerId,
      issuer: input.issuer,
      domain: input.domain,
      organizationId: orgId,
      oidcConfig: {
        clientId: input.clientId,
        clientSecret: input.clientSecret,
        pkce: true,
      },
    });
    return {
      status: 200,
      body: {
        ok: true,
        providerId: result.providerId,
        issuer: result.issuer,
        domain: result.domain,
        organizationId: result.organizationId ?? orgId,
        redirectURI: result.redirectURI,
      },
    };
  } catch (err) {
    const status = errorStatus(err);
    console.error("sso provider registration failed", status, errorCode(err));
    return { status, body: { error: friendlyError(err, status, input.clientSecret) } };
  }
}

export async function handleSsoRegister(request: Request, auth: Auth): Promise<Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }
  const session = (await auth.api.getSession({
    headers: request.headers,
  })) as unknown as SsoSession | null;

  const result = await registerSsoForSession(session, raw, async (body) => {
    return auth.api.registerSSOProvider({
      headers: request.headers,
      body,
    }) as unknown as SsoRegisterResult;
  });
  return json(result.body, result.status);
}
