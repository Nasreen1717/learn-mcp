import { writeFile } from "node:fs/promises";

// Write the request for the enterprise Hyperdrive config to hyperdrive.json (git-ignored).
// The password goes into the file, never onto the screen.
// Usage: node --env-file=.dev.vars db/make-hyperdrive.mjs [env-var] [config-name]
const envName = process.argv[2] ?? "ENTERPRISE_CONNECTOR_DATABASE_URL";
const name = process.argv[3] ?? "learn-mcp-step-07-enterprise";
const raw = process.env[envName];
if (!raw) throw new Error(`${envName} .dev.vars mein nahi mili`);

const u = new URL(raw);
const body = {
  name,
  origin: {
    scheme: "postgres",
    host: u.hostname,
    port: Number(u.port || 5432),
    database: u.pathname.replace(/^\//, ""),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
  },
  caching: { disabled: true },
};
await writeFile("hyperdrive.json", JSON.stringify(body, null, 2));
console.log("hyperdrive.json is ready. Run npx cf hyperdrive create, then delete the file.");
