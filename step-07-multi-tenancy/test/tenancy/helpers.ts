// Cross-tenant suite helpers: register the real tool handlers for one tenant
// context, with a shared in-memory KV and a stub D1/adapter when needed.
import type { McpServer } from "@modelcontextprotocol/server";
import { registerCompanyTools } from "../../src/company-tools";
import { registerMemberTools, type MembersAdapter } from "../../src/members";
import { registerOrderTools } from "../../src/order-tools";
import { registerSalesTools } from "../../src/sales-tools";
import { registerSettingsTools } from "../../src/settings";
import { forTenant } from "../../src/db";
import type { TenantContext } from "../../src/tenant";

// Direct handler call returns the tool result object. Tests use this instead of
// spinning up an MCP client, so the tenant context is exactly what we pass in.
export type ToolEntry = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  config: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (args: any) => Promise<any>;
};

export type CapturedServer = {
  tools: Record<string, ToolEntry>;
  resources: string[];
  prompts: string[];
};

export function captureServer(register: (server: McpServer) => void): CapturedServer {
  const tools: Record<string, ToolEntry> = {};
  const resources: string[] = [];
  const prompts: string[] = [];
  const fake = {
    registerTool: (name: string, config: unknown, handler: ToolEntry["handler"]) => {
      tools[name] = { config, handler };
    },
    registerResource: (name: string) => {
      resources.push(name);
    },
    registerPrompt: (name: string) => {
      prompts.push(name);
    },
  };
  register(fake as unknown as McpServer);
  return { tools, resources, prompts };
}

export function memoryKv() {
  const store = new Map<string, string>();
  const kv = {
    get: async (key: string, type?: string) => {
      const value = store.get(key);
      if (value === undefined) return null;
      return type === "json" ? JSON.parse(value) : value;
    },
    put: async (key: string, value: string) => {
      store.set(key, value);
    },
    delete: async (key: string) => {
      store.delete(key);
    },
  } as unknown as KVNamespace;
  return { kv, store };
}

export function emptyDb(binds?: unknown[][]): D1Database {
  return {
    prepare: () => ({
      bind: (...args: unknown[]) => {
        binds?.push(args);
        return { all: async () => ({ results: [] }) };
      },
    }),
  } as unknown as D1Database;
}

export const noAdapter = async (): Promise<MembersAdapter> => {
  throw new Error("member adapter should not be called");
};

export function toolsForTenant(
  tenant: TenantContext,
  options: {
    kv?: KVNamespace;
    db?: D1Database;
    getAdapter?: () => Promise<MembersAdapter>;
  } = {},
): CapturedServer {
  const kv = options.kv ?? memoryKv().kv;
  const db = options.db ?? emptyDb();
  const getAdapter = options.getAdapter ?? noAdapter;
  return captureServer((server) => {
    registerCompanyTools(server, { tenant, db });
    registerSettingsTools(server, { tenant, kv });
    registerMemberTools(server, { tenant, baseUrl: "https://example.test", getAdapter });
    registerSalesTools(server, {
      orgId: tenant.orgId,
      query: (sql, params) => forTenant(tenant, (q) => q(sql, params)),
    });
    registerOrderTools(server, { orgId: tenant.orgId, tier: tenant.tier });
  });
}
