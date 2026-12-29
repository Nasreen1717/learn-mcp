import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "learn-mcp-step-07",
		compatibilityDate: "2026-12-15",
		entrypoint: "src/index.ts",
		env: {
			DB: bindings.d1({
				name: "learn-mcp-step-07-auth",
				id: "77daff81-3430-4ec1-ac4c-c09effa94632",
			}),
			HYPERDRIVE: bindings.hyperdrive({
				id: "7e0a40c4b84c4ba98eac2699ab6ad59c",
			}),
			HYPERDRIVE_ENTERPRISE: bindings.hyperdrive({
				id: "6c124837517f4d948f03878390be584f",
			}),
			COMPANY_SETTINGS: bindings.kv({
				id: "c75de05f293944a28aef22b152ed4626",
			}),
			BETTER_AUTH_SECRET: bindings.secret(),
			BETTER_AUTH_URL: bindings.secret(),
		},
	},
});