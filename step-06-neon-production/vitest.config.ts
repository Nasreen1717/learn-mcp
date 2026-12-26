import { existsSync } from "node:fs";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Tests ko app_connector se jorna hai (owner RLS bypass karta hai).
// URL git-ignored .dev.vars se aata hai, is file mein kabhi nahi.
if (existsSync(".dev.vars")) process.loadEnvFile(".dev.vars");
const url = process.env.CONNECTOR_DATABASE_URL;
if (url) process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE = url;

export default defineConfig({
  plugins: [cloudflareTest({ config: true })],
});
