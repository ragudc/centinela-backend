# API GraphQL de Centinela Dental — Referencia

Un supergraph federado (Apollo Federation v2) compuesto por tres subgrafos independientes. Todas
las queries y mutations documentadas aquí ya están activas contra los datos sembrados.

**Endpoint:** `POST http://localhost:4000/graphql` · Apollo Sandbox habilitado

---

## Índice

- [catalog](#catalog) — `catalog-service :4001`
- [engagement](#engagement) — `engagement-service :4002`
- [leads](#leads) — `leads-service :4003`
- [Chat en vivo (SSE, fuera de banda)](#chat-en-vivo)
- [Enums](#enums)

---

## catalog

Productos y categorías del catálogo B2B. Sin mutations — el catálogo se administra vía seed, no
desde el frontend.

### Queries

| Firma | Descripción |
|---|---|
| `categories(): [Category!]!` | Todas las categorías, orden alfabético. |
| `category(slug: String!): Category` | Una categoría por slug, con sus productos y subcategorías resueltos. |
| `products(categorySlug: String, search: String): [Product!]!` | `search` filtra por coincidencia insensible a mayúsculas en nombre o descripción. |
| `product(sku: String!): Product` | Un producto por SKU. |

### type Product

```graphql
type Product {
  id: ID!
  sku: String!
  name: String!
  category: Category!
  brandLine: String!
  description: String!
  indications: [String!]!
  price: Money!            # { amount: Int!, currency: String! }
  professionalOnly: Boolean!
  stockStatus: StockStatus!
  imageUrl: String
  specsJson: String
}
```

---

## engagement

Conversaciones del asistente de IA y tickets de escalación. El chat en sí no es GraphQL — ver
[Chat en vivo](#chat-en-vivo) más abajo.

### Queries

| Firma | Descripción |
|---|---|
| `conversations(): [Conversation!]!` | Todas las conversaciones, más recientes primero. |
| `conversation(id: ID!): Conversation` | Incluye el historial completo de mensajes. |
| `escalationTickets(status: EscalationStatus): [EscalationTicket!]!` | Filtro opcional por estado — usado por el inbox. |
| `escalationTicket(id: ID!): EscalationTicket` | Un ticket con su conversación y transcripción resueltas. |

### Mutations

| Firma | Descripción |
|---|---|
| `startConversation(customerName: String, customerEmail: String, channel: String): Conversation!` | Normalmente no hace falta llamarla directo — `/chat/stream` crea la conversación si no existe. |
| `resolveEscalationTicket(id: ID!): EscalationTicket!` | Marca el ticket y la conversación como `RESOLVED`. |

---

## leads

Captura de leads B2B con consentimiento verificable por canal. No hay mutation para enviar
marketing — ver nota abajo.

### Queries

| Firma | Descripción |
|---|---|
| `leads(status: LeadStatus, source: LeadSource, search: String): [Lead!]!` | Lista con filtros opcionales combinables. |
| `lead(id: ID!): Lead` | Un lead con su estado de consentimiento por canal. |

### Mutations

| Firma | Descripción |
|---|---|
| `createLead(input: CreateLeadInput!): Lead!` | Sella `consent<Canal>At` con la hora del servidor solo para los canales marcados `true`. |
| `updateLeadStatus(id: ID!, status: LeadStatus!): Lead!` | Avanza el lead por el pipeline comercial. |
| `updateLeadConsent(input: UpdateLeadConsentInput!): Lead!` | Re-otorgar consentimiento re-sella el timestamp — nunca hereda uno anterior. |
| `revokeLeadConsent(leadId: ID!, channel: String!): Lead!` | Apaga el booleano del canal; conserva el timestamp de otorgamiento para trazabilidad. |

> **Por diseño:** no existe `sendMarketingMessage` ni `launchAdCampaign`. Los modelos
> `MarketingDispatch`/`AudienceSync` viven solo en `DRAFT` hasta que un humano los aprueba con
> credenciales reales — esa mutación queda deliberadamente fuera de este API.

---

## Chat en vivo

`engagement-service :4002` — fuera del gateway.

El streaming de la respuesta del asistente no es GraphQL: es una ruta SSE cruda,
`POST /chat/stream`, porque un stream de texto no encaja en una sola respuesta de GraphQL
clásico.

**Body:** `{ conversationId?, message, customerName?, customerEmail? }` — responde
`text/event-stream`.

| Evento | Payload |
|---|---|
| `conversation` | `{ conversationId }` |
| `delta` | `{ text }` — fragmento de la respuesta en streaming |
| `recommendation` | `{ sku, name, priceCOP, reason }` — Claude llamó a `recommend_product` |
| `escalation` | `{ reason }` — Claude llamó a `escalate_to_human` |
| `done` | `{ messageId }` |
| `error` | `{ message }` — ej. credencial de Claude inválida |

---

## Enums

| Enum | Valores |
|---|---|
| `StockStatus` | `IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK` |
| `ConversationStatus` | `ACTIVE`, `ESCALATED`, `RESOLVED`, `CLOSED` |
| `MessageRole` | `USER`, `ASSISTANT`, `SYSTEM` |
| `EscalationStatus` | `OPEN`, `ACKNOWLEDGED`, `RESOLVED` |
| `LeadSource` | `WEB`, `WHATSAPP`, `SOCIAL`, `MARKETPLACE`, `REFERRAL` |
| `LeadStatus` | `NEW`, `CONTACTED`, `QUALIFIED`, `CONVERTED`, `DISQUALIFIED` |

---

*Centinela Dental — distribuidor autorizado de FGM Dental Group en Colombia. Referencia generada
a partir de los subgrafos reales en `apps/*/src/schema/typeDefs.ts`.*
