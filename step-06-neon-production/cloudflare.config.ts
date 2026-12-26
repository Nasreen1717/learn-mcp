import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "learn-mcp-step-06",
		compatibilityDate: "2026-12-15",
		entrypoint: "src/index.ts",
		env: {
			DB: bindings.d1({
				name: "learn-mcp-step-06-auth",
				id: "a33bfc43-a857-4dd4-ab7e-ed044c21701a",
			}),
			HYPERDRIVE: bindings.hyperdrive({
				id: "eafa26e62b8142428848867d9a946480",
			}),
			BETTER_AUTH_SECRET: bindings.secret(),
			BETTER_AUTH_URL: bindings.secret(),
		},
	},
});