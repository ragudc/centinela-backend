# centinela-backend

Backend for **Centinela Dental** — the online B2B store and AI customer-service assistant for the
authorized Colombian distributor of FGM Dental Group products. Microservices + GraphQL, running
entirely on localhost for now, structured to move to the cloud later without rework.

See `/Users/ragudc/.claude/plans/cuddly-conjuring-stardust.md` for the full design rationale, or
`docs/architecture/next-phase.md` for what's deliberately not built yet.

## Services

| Service | Responsibility | Port |
|---|---|---|
| `apps/gateway` | Apollo Gateway composing both subgraphs into one GraphQL endpoint | 4000 |
| `apps/catalog-service` | Products, categories, pricing (Apollo subgraph, Prisma/Postgres) | 4001 |
| `apps/engagement-service` | RAG chat pipeline, conversations, escalation tickets (Apollo subgraph + SSE) | 4002 |

Local infra: a single `pgvector/pgvector:pg16` Postgres container hosting two databases
(`centinela_catalog`, `centinela_engagement`) — one per service, real schema ownership without two
containers.

## Prerequisites

- Node **20+** (developed against 24.15.0 — see `.nvmrc`, run `nvm use`)
- pnpm (`corepack enable` or `npm i -g pnpm`)
- Docker Desktop running

## Setup

```bash
nvm use                      # Node 24
pnpm install
cp .env.example .env         # edit ANTHROPIC_API_KEY, see note below
pnpm infra:up                # starts Postgres (pgvector) via docker compose
pnpm db:migrate               # Prisma migrations for both services
pnpm --filter catalog-service db:seed       # 19 FGM-line SKUs across 9 categories
pnpm --filter engagement-service db:seed    # embeds products (via catalog-service API) + policy docs
pnpm dev                      # boots catalog-service, engagement-service, gateway together
```

Gateway GraphQL playground: `http://localhost:4000/graphql`.

> **Seed order matters**: `engagement-service`'s seed script pulls the product catalog from
> `catalog-service`'s live GraphQL API to build the knowledge base, so `catalog-service` must be
> running and already seeded first.

## Claude / Smart Ranks proxy

`ANTHROPIC_BASE_URL` is configured in `~/.zshrc` for the Claude Code CLI itself. `engagement-service`
reuses the same proxy for its own runtime chat pipeline via its own `.env` — **but this needs its own
valid `ANTHROPIC_API_KEY` value**. The Claude Code CLI's login is a separate session credential (not
extractable, and not the right kind of credential to reuse programmatically here); confirm with
Smart Ranks whether they issue a standalone API key for this proxy, and set it in `.env`. Until then,
every other part of the system works end-to-end (conversation creation, retrieval, SSE streaming,
error handling) — only the live Claude call itself will fail with `invalid x-api-key`.

## Architecture notes

- **Federation**: Apollo Federation v2 (`buildSubgraphSchema`) with zero cross-subgraph entities —
  there's no live join needed between services in this slice, so the real Federation pitfalls
  (reference-resolver N+1s, composition conflicts) don't come up. Composition happens locally via
  `IntrospectAndCompose`; see `docs/architecture/next-phase.md` for the production alternative.
- **RAG**: local embeddings (`@xenova/transformers`, `all-MiniLM-L6-v2`, 384-dim) → pgvector KNN
  retrieval (`apps/engagement-service/src/rag/retrieval.ts`) → Claude call with `recommend_product`
  / `escalate_to_human` tools (`apps/engagement-service/src/rag/tools.ts`) → persisted as a `Message`
  row with cited chunk ids and token usage — that table *is* the conversation audit trail.
- **Escalation**: `escalate_to_human` (or a manual "talk to a person" action) flips
  `Conversation.status` to `ESCALATED`, creates an `EscalationTicket`, and emits an SSE `escalation`
  event. Tickets are queryable via GraphQL and resolvable via the `resolveEscalationTicket` mutation.

## Environment variables

See `.env.example` for the full list. Notable ones:

- `CATALOG_DATABASE_URL` / `ENGAGEMENT_DATABASE_URL` — per-service Postgres connection strings
- `CATALOG_SERVICE_URL` / `ENGAGEMENT_SERVICE_URL` — used by the gateway to compose subgraphs, and by
  `engagement-service`'s seed script to fetch products
- `ANTHROPIC_BASE_URL` / `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` — Claude access for the chat
  pipeline (default model `claude-sonnet-5`)
- `CORS_ORIGIN` — allowed frontend origin (`http://localhost:3000` by default)

## Cloud deployment (later)

Every service reads config from env vars and ships its own `Dockerfile`. Moving off localhost is
mostly: stand up managed Postgres with the `vector` extension available, point the `*_DATABASE_URL`
vars at it, deploy each service behind its own hostname, and point `CATALOG_SERVICE_URL` /
`ENGAGEMENT_SERVICE_URL` at those hostnames instead of `localhost`. See
`docs/architecture/next-phase.md` for the deferred services and the Federation production path.
