import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "learn-mcp-step-05",
		compatibilityDate: "2026-12-10",
		entrypoint: "src/index.ts",
		env: {
			DB: bindings.d1({
				name: "learn-mcp-step-05-auth",
				id: "19349224-26d3-45a9-879a-3695dd145ce7",
			}),
			BETTER_AUTH_SECRET: bindings.secret(),
			BETTER_AUTH_URL: bindings.secret(),
			DATABASE_URL: bindings.secret(),
		},
	},
});