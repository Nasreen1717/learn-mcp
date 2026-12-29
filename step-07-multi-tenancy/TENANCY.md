# TENANCY.md: How Stockroom keeps companies apart

This is the decision record for how the step 7 server serves many companies (tenants) from one deployment. It compares the three isolation models, records the decision, and lists every place the server touches company data with the tenant context each one gets. It does not change code.

## The three isolation models

| | Shared schema with row-level security (pool) | Schema per tenant (bridge) | Database or Neon project per tenant (silo) |
| --- | --- | --- | --- |
| How data is kept apart | One set of tables; every row has `org_id`; row-level security (RLS) filters rows by the company set for the transaction | One PostgreSQL schema per company in one database; each company's tables live in its own schema | One database (or one Neon project) per company, reached through its own connection |
| Isolation | Logical: a single missing policy or a query run without the company set can leak rows, so RLS must be forced and tested | Stronger table separation inside one database, but still one database and one set of server roles; a missing schema switch can read the wrong schema | Physical: a connection only reaches one company's data. A bug cannot read another company's rows |
| Cost | Lowest: one database, one connection pool, one set of migrations | Medium: one database, many schemas; tooling and migrations must loop over schemas | Highest: one database per company, with Neon branch and connection limits to watch |
| Migrations | Once on one set of tables | Must run on every schema, keeping them identical | Must run on every database; a tenant behind on migrations breaks tools unless one script updates all |
| Noisy neighbours | One company's heavy queries can slow everyone; needs per-company limits, or move heavy tenants to a dedicated database | Same database, so the same risk | A tenant's load stays in its own database |
| Backups and restore | One backup for all; restoring one tenant's rows is manual | One database backup; restoring one tenant means restoring one schema | Per-tenant backup and restore; easy to move or delete one customer |
| Compliance | Shared hardware and backups; suitable for most small customers with the standard terms | Same shared infrastructure, slightly clearer logical boundary | Best for contracts that demand separation, residency, or an audit boundary |

## Decision

**Use shared tables with row-level security for most companies, and a dedicated Neon database for an "enterprise" tier.**

- Most Stockroom customers are small distributors and retailers. They share one deployment and one set of tables with RLS forced on every business table. The company for each transaction is set with `set_config('app.tenant_id', $1, true)` through one helper (`forTenant`), and Hyperdrive query caching is off so a cached answer can never carry one company's rows to another.
- An enterprise customer (for example a large retailer that asks for its own database) gets its own Neon database, reached through its own Hyperdrive config. The same numbered migrations are applied to it by one script that walks every tenant database.
- A `tenants` table (`org_id`, `tier`, `database binding name`) lives in the shared database and one tenant router (`src/db.ts`) decides which database a request uses. Tools never know which tier they are talking to.
- The `app_connector` role can only read its own company's row in `tenants` (RLS plus `SELECT` only), so tools cannot change their own route. Routes are written by the owner with `db/seed-tenant.mjs`.
- A new company with no row yet starts on the shared tier. If an enterprise company's route names a Hyperdrive binding that this Worker does not have, the request fails with a clear "not ready yet" error; it never falls back to the shared database.
- Every migration is applied to every tenant database with one script: `npm run migrate:all` runs `001` to `007` (and any later files) against the shared and enterprise databases.
- A schema per tenant is not chosen: it adds migration and schema-switching work without the physical separation an enterprise contract asks for.
- A separate deployment per customer is not chosen: every update would ship many times and cost grows with each customer.

## How each place gets the tenant context

The company (`orgId`) comes only from the verified token, which speaks for one company for its whole life. The company is resolved once per request into `{ orgId, userId, role, tier }`. No tool, resource or prompt ever accepts an `org_id` or `user_id` as input.

| Where the server touches company data | Today (step 6 code) | Plan for step 7 |
| --- | --- | --- |
| Token and sign-in (Better Auth, D1) | `requireMcpAuth` verifies the token; `index.ts` looks up the user's first membership in D1 | Resolve the company from the verified token; re-check membership and current role in `member` on every request, so a removed member or demoted admin loses access on the next call |
| Auth database (D1): `user`, `organization`, `member`, `invitation` | Organization plugin created a personal company per user; `list_company_members` reads `member` for the caller's `orgId` | One tenant module owns these reads and writes; membership and role checks live there; invite/remove write through the auth database adapter inside the caller's tenant context, with the caller's admin role checked first |
| Neon business tables (`customers`, `categories`, `products`, `orders`, `order_items`) | Every query goes through `forTenant`, which sets `app.tenant_id` for one transaction; RLS is enabled and forced | Same `forTenant`, now behind the tenant router: shared Hyperdrive config for shared tier, the company's own Hyperdrive config for enterprise tier |
| Tools: `whoami`, `list_company_members`, `describe_schema`, `answer_business_question`, `compare_designs`, `list_orders`, `get_sales_summary`, `create_order` | Tools receive `orgId` from `authInfo.extra`, which the handler filled from D1 | Tools receive the resolved tenant context; the `orgId` inside it comes only from the token; `list_company_members` stays admin-only |
| New company tools in this step: `list_my_companies`, `get_company_settings`, `update_company_settings`, `invite_member`, `remove_member` | Not built yet | `list_my_companies` lists the companies the user belongs to and tells them to reconnect to switch; settings tools and member tools are admin-only where needed and return 403-style errors to members |
| Workers KV (company settings cache) | Not bound yet | Key built with `tenantKey(ctx, "settings")` -> `org:<orgId>:settings`; written and cleared on update so two companies can never share an entry |
| Hyperdrive | One shared Hyperdrive config (`HYPERDRIVE`) with query caching off | Tenant router picks `HYPERDRIVE` for shared tier or the company's own binding (`HYPERDRIVE_ENTERPRISE`) from the `tenants` table; no tool code knows the difference; the Worker holds no connection string |
| Resources and prompts | None are registered in the step 6 server | If added, handlers get the same tenant context; they never take a company or user ID from arguments |
| Logs | `console.error` logs the tool name, the error code, and (in one tool) the question key; never row data | Logs carry `orgId` and `requestId` for tracing, never customer rows, tokens or connection strings |
| Durable Objects, queues, Workflows, tasks and events (later steps) | Not built yet | Everything carries a `TenantEnvelope` (`orgId`, `userId`, `requestId`) built from the tenant context; keys and object names use `tenantKey` / `tenantObjectName`; a handler acting for a user re-checks membership and role before each consequential action |

## Limits written down

- **Invitations do not send email.** The server has no email delivery, so an invitation can only be accepted on a signed-in page by a user whose verified email matches the invitation. Anyone else is refused.
- **A token speaks for one company.** There is no switch-company tool; the user reconnects choosing the other company when they want to work there.

## Cross-tenant test results

Pending: this section will record the results of `test/tenancy/` once instruction 7 adds the suite (shared-tier and dedicated-tier companies, guessed order IDs, resource URIs, KV keys, a query with its `WHERE` clause removed, switching to a company the caller does not belong to, and access after removal).
