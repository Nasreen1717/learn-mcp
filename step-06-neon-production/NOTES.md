Live URL: https://learn-mcp-step-06.nasreen-learn.workers.dev/mcp

# Step 06: Production Data Tools on Neon

## What I built
- `list_orders`: filters (date range, customer, product) and cursor pagination
- `get_sales_summary`: totals by month, product or customer
- `create_order`: validated, runs in one transaction, copies the product price into `unit_price`

## Design choices
- The Worker connects through Cloudflare Hyperdrive. Pooling reuses database connections across short requests.
- Hyperdrive query caching is off, because the cache does not see the company setting.
- Two roles: the owner role runs migrations. The Worker uses `app_connector`, which cannot change the schema and has no BYPASSRLS.
- Row-level security is enabled and forced on all 6 tables.
- Each tool runs inside `forTenant`, which sets `app.tenant_id` for one transaction. The company comes from the verified token, never from tool input.
- Production uses the Neon `step-06` branch. Local development uses a separate dev branch.

## Which check catches which bug
| Planted bug | Caught by |
|---|---|
| Policy with `WITH CHECK (true)` | Data matrix test |
| Query outside `forTenant` | Data matrix test |
| Tool query with no `org_id` in WHERE | Query check (the data matrix cannot catch it, because RLS still hides the other company's rows) |

All three bugs were removed after they were caught.

## How to run
    npm install
    npm run typecheck
    npm test
    npm run dev

Secrets stay in `.dev.vars` (local) and Worker secrets (production).

## Reflection
1. What I learned: RLS database level par har company ka data alag aur secure rakhta hai. Is tarah agar query mein org_id filter miss bhi ho jaye, tab bhi doosri company ka data access nahi hota. 
2. What was hard and how I got past it: dev.vars mein dev branch ka URL set tha, jabke mujhe Step 06 ke liye seed database use karna tha.Neon ka hostname check kiya aur correct database URL set kar diya.
3. What I will learn next: Tenant Isolation implement karna aur cross-tenant tests run karna, taake confirm ho sake ke ek company doosri company ka data access nahi kar sakti.