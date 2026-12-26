import { existsSync } from "node:fs";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Query check OWNER role se chalta hai (RLS bypass), sirf step-06-dev par.
// Is se pata chalta hai ke query ka apna org_id filter kaam karta hai ya nahi.
if (existsSync(".dev.vars")) process.loadEnvFile(".dev.vars");
const url = process.env.DATABASE_URL;
if (url) process.env.CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE = url;

export default defineConfig({
  plugins: [cloudflareTest({ config: true })],
  test: { include: ["test/query-check.check.ts"] },
});