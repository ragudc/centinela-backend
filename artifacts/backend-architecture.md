# Backend de Centinela Dental — Arquitectura

Microservicios en Node.js/TypeScript detrás de un gateway GraphQL federado: catálogo, motor de
conversación con RAG sobre Claude, y captura de leads con consentimiento — todo corriendo en
localhost, con las costuras ya listas para desplegar en la nube.

**Repo:** `centinela-backend` · **Runtime:** Node 24, pnpm workspaces · **Estado:** vertical slice funcional

---

## 1. Topología

Apollo Federation v2 compone tres subgrafos independientes en un único endpoint GraphQL. Cada
servicio es dueño de su propia base de datos — no hay tablas compartidas ni joins directos entre
servicios.

```mermaid
graph LR
  FE["centinela-frontend<br/>Next.js · :3000"]
  GW["gateway<br/>Apollo Gateway · :4000"]
  CS["catalog-service<br/>:4001"]
  ES["engagement-service<br/>:4002"]
  LS["leads-service<br/>:4003"]
  PGC[("centinela_catalog")]
  PGE[("centinela_engagement<br/>+ pgvector")]
  PGL[("centinela_leads")]
  SR["Smart Ranks proxy<br/>(Claude)"]

  FE -- "GraphQL" --> GW
  FE -- "SSE /api/chat" --> ES
  GW -- "IntrospectAndCompose" --> CS
  GW --> ES
  GW --> LS
  CS --> PGC
  ES --> PGE
  LS --> PGL
  ES -- "@anthropic-ai/sdk" --> SR
```

*Fig. 1 — la conexión SSE del chat evita el gateway a propósito: el streaming no encaja en una
sola respuesta GraphQL.*

| Servicio | Puerto | Responsabilidad |
|---|---|---|
| `gateway` | 4000 | Apollo Gateway, compone los 3 subgrafos vía `IntrospectAndCompose`. Sin estado propio. |
| `catalog-service` | 4001 | Productos y categorías. Apollo standalone + Prisma. 19 SKUs sembrados en 9 líneas FGM. |
| `engagement-service` | 4002 | Fastify: subgrafo Apollo en `/graphql` + SSE cruda en `/chat/stream`. RAG + escalaciones. |
| `leads-service` | 4003 | Captura de leads con consentimiento verificable por canal. Adaptadores de envío en `DRAFT` únicamente. |

---

## 2. Federación: cero entidades cruzadas, a propósito

Cada subgrafo usa `buildSubgraphSchema` (Federation v2) pero ninguno declara `@key` ni resuelve
referencias de otro subgrafo. No hay un join vivo real entre, por ejemplo, un `Lead` y un
`Product` en este slice — cuando `engagement-service` recomienda un producto, denormaliza
`sku`/`name`/`priceCOP` directamente en el payload de la herramienta de Claude en vez de pedirle
el dato a `catalog-service`. Evita los problemas reales de Federation (N+1 en reference
resolvers, conflictos de composición) porque nunca se activa ese camino.

> **Deuda conocida:** `IntrospectAndCompose` resuelve el supergraph sondeando los subgrafos al
> arrancar — cómodo en local, explícitamente no recomendado por Apollo en producción. El camino
> de salida es `rover supergraph compose` contra un `supergraph.yaml` estático.

---

## 3. Motor RAG: un turno de conversación, de punta a punta

El asistente nunca improvisa: cada respuesta se ancla en los fragmentos recuperados por similitud
vectorial antes de llamar a Claude, y cada turno queda persistido con qué fragmentos citó y
cuántos tokens costó.

```mermaid
sequenceDiagram
  participant U as Comprador
  participant W as ChatWidget (frontend)
  participant ES as engagement-service
  participant DB as pgvector (384-dim)
  participant AI as Claude (Smart Ranks)

  U->>W: escribe mensaje
  W->>ES: POST /chat/stream
  ES->>ES: embedText() · Xenova/all-MiniLM-L6-v2
  ES->>DB: SELECT ... ORDER BY embedding <=> $1 LIMIT 5
  DB-->>ES: 5 knowledge_chunks citados
  ES->>AI: system prompt + historial + tools
  AI-->>ES: stream de texto + tool_use
  ES-->>W: SSE delta / recommendation / escalation
  ES->>ES: persist Message (citedChunkIds, tokenUsage)
```

*Fig. 2 — la tabla `Message` es a la vez el historial de la conversación y su bitácora de
auditoría; no existe un log separado.*

**Dos herramientas, no texto libre.** Claude no "adivina" cuándo recomendar un producto o
escalar — llama a `recommend_product(sku, reason)` o `escalate_to_human(reason)` como tool calls
estructurados, auditables y con efectos de sistema deterministas (crear un `EscalationTicket`,
actualizar el estado de la conversación).

---

## 4. Modelo de datos por servicio

| Servicio | Entidades | Nota |
|---|---|---|
| `catalog-service` | `Category`, `Product` | Precio en `priceCOP` (entero, sin decimales — pesos colombianos no usan centavos en este catálogo). |
| `engagement-service` | `Conversation`, `Message`, `EscalationTicket`, `KnowledgeDocument`, `KnowledgeChunk` | `KnowledgeChunk.embedding` es `vector(384)` vía extensión `pgvector` — Prisma lo tipa como `Unsupported`, la búsqueda KNN se hace con `$queryRaw`. |
| `leads-service` | `Lead`, `MarketingDispatch`, `AudienceSync`, `AudienceSyncMember` | Consentimiento por canal: booleano + timestamp independientes para email/SMS/WhatsApp. Revocar apaga el booleano, conserva el timestamp de auditoría. |

---

## 5. Adaptadores de leads: tubería de marketing, no gatillo

`leads-service` construye la infraestructura de captura y los adaptadores de salida — nunca la
acción de enviar. El schema GraphQL no expone ninguna mutación que dispare un envío real o una
campaña paga.

| Canal | Proveedor | Estado |
|---|---|---|
| Email | Resend | noop por defecto |
| SMS / WhatsApp | Twilio · Meta WhatsApp Cloud API | noop por defecto |
| Audiencias de ads | Meta Ads · Google Ads | solo `syncAudience`, hash SHA-256 — sin `launchCampaign` |

Cada `MarketingDispatch`/`AudienceSync` nace en estado `DRAFT`. Pasar a `SENT`/`SYNCED` requiere
credenciales reales del proveedor y una aprobación humana explícita — estructuralmente, no solo
por convención.

---

## 6. Bitácora: causas raíz resueltas en el camino

No son notas cosméticas — cada una bloqueaba silenciosamente algo que parecía funcionar.

- **`packages/config` — `loadEnv<T>(schema: ZodType<T>)` tipaba mal los valores con `.default()`.**
  El genérico forzaba el tipo de entrada de Zod a igualar el de salida; con un campo por defecto,
  entrada ≠ salida, y TypeScript inferías `string | undefined` aunque el valor en runtime siempre
  estuviera definido. Se manifestó como error real recién cuando Fastify y el SDK de Anthropic
  exigieron el tipo exacto.

- **Prisma Client — dos servicios con la misma versión de `@prisma/client` compartían la misma
  carpeta física en el store de pnpm.** Generar el cliente de un servicio sobrescribía en
  silencio el del otro. Solución: `output` explícito por servicio en cada `schema.prisma`.

- **Fastify + pino — pasar un `loggerInstance` concreto a `Fastify()` infiere un tipo más
  específico que el `FastifyInstance` genérico** que otras funciones esperan recibir — una
  variance real de TypeScript, no un bug de versiones. Se resolvió haciendo genérico el tipo del
  `Logger` en la función consumidora.

---

*Centinela Dental — distribuidor autorizado de FGM Dental Group en Colombia. Documento generado a
partir del estado real del repositorio.*
