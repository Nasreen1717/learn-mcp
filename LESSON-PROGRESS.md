# Lesson progress

- Step: 07 — Multi-Tenant MCP Servers and Databases (class 6 of 15)
- Done: Steps 00–06 tagged `step-NN-done`.
- Instruction 1 done: step 6 code copied to `step-07-multi-tenancy/` as `learn-mcp-step-07`; own D1, Neon branch, Hyperdrive `7e0a40c4...`; typecheck and tests passed.
- Instruction 2 done: `TENANCY.md` comparison and decision (shared schema + RLS; dedicated Neon database for enterprise).
- Instruction 3 done: `src/tenant.ts`, `src/company-tools.ts`, company picker, per-request tenant resolution and tests.
- Instruction 4 done: `007_tenants.sql`, tenant router in `src/db.ts` (`shared` vs `enterprise`), `HYPERDRIVE_ENTERPRISE` bound to dedicated Neon branch, migrations and seeds done.
- Instruction 5 done: company settings in Neon + KV (`COMPANY_SETTINGS`), `list_my_companies`, `invite_member`/`remove_member`, `/accept-invitation` page, tests passing.
- Instruction 6 optional SSO done: `@better-auth/sso`, `0002_sso.sql`, `/sso-setup`, `/sign-in` company SSO, SSO limits in `TENANCY.md`.
- Instruction 7 done and committed `bb37681`: cross-tenant suite in `test/tenancy/` (13 tests); full suite 9 files / 127 tests; `TENANCY.md` results filled.
- Instruction 8 deploy and client tests done: deployed at `https://learn-mcp-step-07.nasreen-learn.workers.dev/mcp`; `BETTER_AUTH_SECRET` updated by PowerShell; remote D1 seeded with `demo`, `enterprise-demo`, test users. Claude and ChatGPT verified: demo/enterprise data apart, order #121/#122 refusals both directions, member settings refused, two-company `both@example.test` picker works in both companies, admin settings updates (demo EUR, enterprise AED). Screenshots saved: `claude.png`, `chatgpt.png`, `chatgpt-2.png`.
- Talk it through with teacher done. Practice questions skipped by learner (optional). `NOTES.md` written with live `/mcp` URL and 3-line reflection in learner's own words.
- Next: submission checklist, learner commits/pushes in GitHub Desktop, tags `step-07-done`, pushes tag, and submits/updates the form with fork URL, last step completed and live `/mcp` URL.
- Ideas to check again: why company comes only from verified token; what a tenant envelope carries; how router picks shared vs dedicated database.
