# Next-phase services (not built in this vertical slice)

This slice ships `gateway`, `catalog-service`, and `engagement-service` — enough for a
working store + AI assistant end to end. The rest of the eventual system is named here
so the scope is visible, not because it's stubbed in code.

| Service | Responsibility | Why deferred |
|---|---|---|
| `auth-service` | Buyer/clinic accounts, professional-buyer verification, sessions | No login flow needed to demo catalog + AI assistant |
| `orders-service` | Cart, checkout, order lifecycle | Needs auth + payments first |
| `payments-service` | Payment processing, invoicing (COP/USD) | No real payment provider wired yet |
| `inventory-service` | Real-time stock levels, warehouse sync | Catalog service ships static `stockStatus` for now |
| `notifications-service` | Transactional email/WhatsApp/SMS for order + escalation events (triggered automatically by internal system events, no marketing opt-in involved) | No messaging provider credentials configured yet |
| `analytics-service` | Aggregated reporting over conversations/orders | No independent read model needed until conversation volume matters |

**`leads-service` is no longer purely deferred.** Its build plan — lead capture with per-channel
consent, a Federation v2 subgraph, pluggable email/SMS/WhatsApp adapters, and a Meta/Google Ads
audience-sync integration pattern — is documented as a runnable Claude Code skill at
`.claude/skills/leads-marketing-campaigns/SKILL.md`. That skill builds the infrastructure only: data
model, GraphQL API, adapters gated behind env-var credentials, capture form, and an internal leads
panel. It deliberately stops short of sending real marketing messages or launching real paid
campaigns — every real send or campaign requires real provider credentials the user supplies and
explicit human approval per action. Don't confuse it with `notifications-service` above, which is a
separate, still-deferred, purely transactional service.

## Federation

Local dev composes the supergraph via Apollo Gateway's `IntrospectAndCompose`, which
polls each subgraph's `/graphql` endpoint at startup. This is explicitly **not**
recommended by Apollo for production. Before any cloud deployment, switch to
`rover supergraph compose` against a static `supergraph.yaml` / published subgraph SDLs,
so composition happens at build time instead of at gateway boot.

## Cloud deployment

Every service already reads its config from env vars (`DATABASE_URL`, service URLs,
`ANTHROPIC_*`, `PORT`, `CORS_ORIGIN`) and ships a `Dockerfile`, so moving off localhost
is mostly: stand up managed Postgres (with the `vector` extension available — e.g. RDS
+ pgvector, Supabase, or Neon), point the `*_DATABASE_URL` vars at it, deploy each
service's image behind its own hostname, and point `CATALOG_SERVICE_URL` /
`ENGAGEMENT_SERVICE_URL` at those hostnames instead of `localhost`. Add Redis when any
service needs cross-instance pub/sub, rate limiting, or shared cache — not needed yet.
