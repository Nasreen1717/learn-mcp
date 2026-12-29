// Step 07: company settings (currency, fiscal year start, sales threshold).
// Settings Neon mein hain (RLS ke saath) aur Workers KV mein cache hote hain.
// Cache key tenantKey se banti hai: org:<orgId>:settings. Do companies ki key kabhi ek nahi.
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/server";
import { forTenant } from "./db";
import { requireAdmin } from "./roles";
import { TenantRouteError, tenantKey, type TenantContext } from "./tenant";
import type { Query } from "./sales-tools";

export const companySettingsSchema = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/),
  fiscalYearStartMonth: z.number().int().min(1).max(12),
  salesThreshold: z.number().min(0),
});

export type CompanySettings = z.infer<typeof companySettingsSchema>;

// Nayi company ki settings jab tak koi update na kare.
export const DEFAULT_SETTINGS: CompanySettings = {
  currency: "USD",
  fiscalYearStartMonth: 1,
  salesThreshold: 0,
};

// KV ka data ek waqt tak hi chalta hai; update par key delete bhi hoti hai.
export const SETTINGS_CACHE_TTL_SECONDS = 300;

type SettingsPatch = Partial<CompanySettings>;

// forTenant jaisa runner. Tests mein nakli runner de dete hain, is liye logic alag hai.
type Run = (
  ctx: { orgId: string; tier: TenantContext["tier"] },
  fn: (q: Query) => Promise<CompanySettings>,
) => Promise<CompanySettings>;

function mapRow(row: Record<string, unknown>): CompanySettings {
  return {
    currency: String(row.currency),
    fiscalYearStartMonth: Number(row.fiscal_year_start_month),
    salesThreshold: Number(row.sales_threshold),
  };
}

// KV key: org:<orgId>:settings
export function settingsKey(tenant: Pick<TenantContext, "orgId">): string {
  return tenantKey(tenant, "settings");
}

// Pehle KV cache dekho. Na mile ya kharab ho to Neon (forTenant) se parho aur cache bhar do.
export async function getCompanySettings(
  tenant: Pick<TenantContext, "orgId" | "tier">,
  kv: KVNamespace,
  run: Run = forTenant,
): Promise<CompanySettings> {
  const key = settingsKey(tenant);
  const cached = await kv.get(key, "json");
  const parsed = companySettingsSchema.safeParse(cached);
  if (parsed.success) return parsed.data;

  const settings = await run(tenant, async (q) => {
    const res = await q(
      `SELECT currency, fiscal_year_start_month, sales_threshold
       FROM company_settings WHERE org_id = $1`,
      [tenant.orgId],
    );
    const row = res.rows[0];
    return row ? mapRow(row) : { ...DEFAULT_SETTINGS };
  });

  await kv.put(key, JSON.stringify(settings), { expirationTtl: SETTINGS_CACHE_TTL_SECONDS });
  return settings;
}

// Admin update: ek hi transaction mein current row parho, patch lagao, save karo.
// Commit ke baad cache key delete, taake agla read naya data laye.
export async function updateCompanySettings(
  tenant: Pick<TenantContext, "orgId" | "tier">,
  kv: KVNamespace,
  patch: SettingsPatch,
  run: Run = forTenant,
): Promise<CompanySettings> {
  const saved = await run(tenant, async (q) => {
    const current = await q(
      `SELECT currency, fiscal_year_start_month, sales_threshold
       FROM company_settings WHERE org_id = $1`,
      [tenant.orgId],
    );
    const base = current.rows[0] ? mapRow(current.rows[0]) : DEFAULT_SETTINGS;
    const next: CompanySettings = {
      currency: patch.currency ?? base.currency,
      fiscalYearStartMonth: patch.fiscalYearStartMonth ?? base.fiscalYearStartMonth,
      salesThreshold: patch.salesThreshold ?? base.salesThreshold,
    };

    const res = await q(
      `INSERT INTO company_settings
         (org_id, currency, fiscal_year_start_month, sales_threshold, updated_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (org_id) DO UPDATE SET
         currency = EXCLUDED.currency,
         fiscal_year_start_month = EXCLUDED.fiscal_year_start_month,
         sales_threshold = EXCLUDED.sales_threshold,
         updated_at = now()
       RETURNING currency, fiscal_year_start_month, sales_threshold`,
      [tenant.orgId, next.currency, next.fiscalYearStartMonth, next.salesThreshold],
    );
    return mapRow(res.rows[0]!);
  });

  await kv.delete(settingsKey(tenant));
  return saved;
}

function fail(message: string) {
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

function formatSettings(settings: CompanySettings): string {
  return (
    `Currency ${settings.currency}; ` +
    `fiscal year starts in month ${settings.fiscalYearStartMonth}; ` +
    `sales threshold ${settings.salesThreshold}.`
  );
}

export function registerSettingsTools(
  server: McpServer,
  ctx: { tenant: TenantContext; kv: KVNamespace },
) {
  const { tenant, kv } = ctx;

  server.registerTool(
    "get_company_settings",
    {
      title: "Get company settings",
      description:
        "Read the signed-in user's company settings: currency, fiscal year start month and sales " +
        "threshold. Any member of the company can read them.",
      inputSchema: z.object({}),
      outputSchema: companySettingsSchema,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async () => {
      try {
        const settings = await getCompanySettings(tenant, kv);
        return {
          content: [{ type: "text", text: `Company settings: ${formatSettings(settings)}` }],
          structuredContent: settings,
        };
      } catch (err) {
        if (err instanceof TenantRouteError) return fail(err.message);
        console.error("get_company_settings failed", (err as { code?: string }).code ?? "unknown");
        return fail("Could not read company settings right now. Try again in a moment.");
      }
    },
  );

  server.registerTool(
    "update_company_settings",
    {
      title: "Update company settings",
      description:
        "Change one or more settings for the signed-in user's company: currency (3-letter uppercase " +
        "code like USD), fiscal year start month (1-12) and sales threshold (amount, 0 or more). " +
        "Admin-only: members get a 403 error. Provide at least one field to change.",
      inputSchema: z.object({
        currency: z.string().regex(/^[A-Z]{3}$/).describe("3-letter uppercase currency code like USD").optional(),
        fiscalYearStartMonth: z.number().int().min(1).max(12).describe("Month the fiscal year starts (1-12)").optional(),
        salesThreshold: z.number().min(0).max(1_000_000_000).describe("Sales threshold amount, 0 or more").optional(),
      }),
      outputSchema: companySettingsSchema,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ currency, fiscalYearStartMonth, salesThreshold }) => {
      // Role har call par fresh tenant context se aata hai. Admin check pehle, taake member ko kuch pata na chale.
      const denied = requireAdmin(tenant.role, "update company settings");
      if (denied) return denied;
      if (currency === undefined && fiscalYearStartMonth === undefined && salesThreshold === undefined) {
        return fail("Nothing to update. Provide currency, fiscalYearStartMonth or salesThreshold.");
      }
      try {
        const saved = await updateCompanySettings(tenant, kv, {
          currency,
          fiscalYearStartMonth,
          salesThreshold,
        });
        return {
          content: [{ type: "text", text: `Company settings updated: ${formatSettings(saved)}` }],
          structuredContent: saved,
        };
      } catch (err) {
        if (err instanceof TenantRouteError) return fail(err.message);
        console.error("update_company_settings failed", (err as { code?: string }).code ?? "unknown");
        return fail("Could not update company settings right now. Try again in a moment.");
      }
    },
  );
}
