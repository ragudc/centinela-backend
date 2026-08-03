---
name: leads-marketing-campaigns
description: Construye leads-service (captura de leads B2B + consentimiento) y los adaptadores de salida para email/SMS/WhatsApp/ads (Meta y Google) — usar cuando se pida un formulario de "solicitar cotización"/newsletter, captura de leads, o integrar campañas de marketing digital; NO ejecuta envíos ni campañas reales.
---

## Alcance de esta skill — leer antes de empezar

Esta skill construye **tubería**, no **gatillo**. El entregable es: un microservicio de leads con
modelo de consentimiento verificable, un subgrafo GraphQL, adaptadores de salida (email/SMS/WhatsApp/
ads) con credenciales por variable de entorno, un formulario de captura en el frontend y un panel
interno de leads. Esta skill **nunca** implementa el código que de hecho dispara un envío masivo real,
una campaña paga real, o un mensaje real a un contacto real de forma automática — eso requiere (a)
credenciales de proveedor reales que el usuario debe proveer explícitamente, y (b) una aprobación
humana explícita antes de cada envío o campaña. Si en algún punto la tarea que te pidieron es "envía
esta campaña" o "publica este anuncio" en vez de "construye la infraestructura", detente y pide
confirmación humana explícita — no lo hagas de forma autónoma.

## Contexto: arquitectura ya establecida (verificado en el repo)

Monorepo pnpm con tres servicios ya construidos, todos siguiendo el mismo esqueleto:

- `apps/gateway` (puerto 4000) — Apollo Gateway (`ApolloGateway` + `IntrospectAndCompose`), compone
  subgrafos vía una lista `{ name, url }` en `apps/gateway/src/index.ts`. Las URLs vienen de
  `apps/gateway/src/env.ts` (zod).
- `apps/catalog-service` (puerto 4001) — subgrafo Apollo Federation v2 standalone
  (`startStandaloneServer`), Prisma/Postgres propio, sin Fastify. Este es el patrón más simple y es
  el que debe copiar `leads-service` (no necesita SSE ni streaming).
- `apps/engagement-service` (puerto 4002) — Fastify + `@as-integrations/fastify` porque además expone
  una ruta SSE cruda (`/chat/stream`) para el streaming del chat con Claude. Este patrón es más pesado
  de lo que `leads-service` necesita, pero su modelo `Conversation` / `Message` / `EscalationTicket`
  (`apps/engagement-service/prisma/schema.prisma`) y sus resolvers
  (`apps/engagement-service/src/resolvers/index.ts`) son la referencia a seguir para el modelo
  `Lead` y para el panel de leads del frontend, porque ya resuelve el mismo problema de forma (lista +
  detalle + acción de estado) que "actualizar consentimiento de un lead" necesita.

Utilidades compartidas en `packages/config` que todo servicio nuevo **debe** reutilizar:

- `loadEnv(schema)` en `packages/config/src/env.ts` — valida `process.env` contra un `ZodType` y
  lanza con un listado legible de errores si falta algo. Cada servicio define su propio
  `src/env.ts` con su propio schema zod y llama `loadEnv(schema)` — nunca lee `process.env`
  directamente en otro lugar del código.
- `createLogger(service)` en `packages/config/src/logger.ts` — pino, con `pino-pretty` fuera de
  producción.

Precedente de credenciales externas: `engagement-service` lee `ANTHROPIC_BASE_URL` /
`ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` desde su propio `.env`, validadas con zod vía `loadEnv`,
nunca hardcodeadas (`apps/engagement-service/src/env.ts`). Cada adaptador de esta skill sigue
exactamente el mismo patrón: una entrada zod por credencial, con default solo para valores no
secretos (URLs, nombres de remitente), nunca para API keys.

Infra: `docker-compose.yml` levanta un único contenedor `pgvector/pgvector:pg16`; las bases de datos
individuales (`centinela_catalog`, `centinela_engagement`) se crean en
`docker/postgres-init/01-create-databases.sh`, que corre una vez al primer `docker compose up` (los
scripts de `docker-entrypoint-initdb.d` no vuelven a correr si el volumen ya existe — si el contenedor
ya está inicializado, la nueva base se crea manualmente, ver más abajo).

`docs/architecture/next-phase.md` documenta servicios diferidos, incluido `notifications-service`
("Email/WhatsApp/SMS delivery for order + escalation events") — es un servicio **distinto** al que
construye esta skill: `notifications-service` es transaccional (confirmación de pedido, escalación
resuelta), dispara automáticamente sobre eventos internos del sistema y no necesita opt-in de
marketing. `leads-service` es de **marketing saliente** (campañas, newsletters, remarketing en ads),
sujeto a régimen de protección de datos y consentimiento explícito por canal, y nunca dispara
automáticamente. No los fusiones.

## Decisión: base de datos propia `centinela_leads` (no reutilizar `centinela_engagement`)

Usa una base de datos nueva, **no** la de `engagement-service`. Razones:

1. **Aislamiento de cumplimiento**: los datos de `Lead` incluyen PII de marketing con consentimiento
   explícito bajo la Ley 1581 de 2012 (habeas data, Colombia) — retención, derecho al olvido y
   auditoría de consentimiento tienen requisitos distintos a los de `Conversation`/`Message`
   (que son un log de soporte, no una base de marketing). Mezclar ambas complica implementar un
   borrado selectivo cuando un lead revoca consentimiento.
2. **Mismo patrón ya establecido**: el proyecto ya usa "una base de datos por servicio, un dueño de
   esquema por base" (`centinela_catalog` vs `centinela_engagement`), cada una con sus propias
   migraciones Prisma independientes. `leads-service` sigue la misma convención en vez de ser una
   excepción.
3. **Sin acoplamiento de lifecycle**: `centinela_engagement` requiere la extensión `vector` para
   embeddings RAG; `leads-service` no hace búsqueda vectorial, así que no tiene sentido acoplar sus
   migraciones al mismo esquema/extensión.

## 1. Backend: `apps/leads-service`

Copia el esqueleto de `apps/catalog-service` (standalone Apollo, sin Fastify — no hay streaming en
este servicio).

### 1.1 `package.json`

Mismas dependencias que `catalog-service`, más un cliente HTTP para los adaptadores (usa `fetch`
nativo de Node 24, no agregues `axios` — ningún otro servicio del repo lo usa):

```json
{
  "name": "leads-service",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc -p tsconfig.json",
    "start": "node dist/index.js",
    "db:migrate": "prisma migrate dev --schema prisma/schema.prisma",
    "db:generate": "prisma generate --schema prisma/schema.prisma"
  },
  "dependencies": {
    "@apollo/server": "^4.11.2",
    "@apollo/subgraph": "^2.9.3",
    "@centinela/config": "workspace:*",
    "@prisma/client": "^5.22.0",
    "graphql": "^16.9.0",
    "graphql-tag": "^2.12.6",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "prisma": "^5.22.0",
    "tsx": "^4.19.2",
    "typescript": "^5.7.2",
    "pino-pretty": "^13.0.0"
  }
}
```

Copia `tsconfig.json` tal cual de `catalog-service` (extiende `tsconfig.base.json`, `rootDir: src`,
`outDir: dist`).

### 1.2 `src/env.ts`

```ts
import { loadEnv } from "@centinela/config";
import { z } from "zod";

const schema = z.object({
  LEADS_DATABASE_URL: z.string().url(),
  LEADS_SERVICE_PORT: z.coerce.number().default(4003),

  // --- Adaptador de email (elige UN proveedor; ver sección de adaptadores) ---
  EMAIL_PROVIDER: z.enum(["resend", "sendgrid", "postmark", "none"]).default("none"),
  EMAIL_API_KEY: z.string().optional(),
  EMAIL_FROM_ADDRESS: z.string().email().optional(),

  // --- Adaptador de SMS/WhatsApp ---
  MESSAGING_PROVIDER: z.enum(["twilio", "meta_whatsapp_cloud", "none"]).default("none"),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_WHATSAPP_FROM: z.string().optional(),
  META_WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  META_WHATSAPP_ACCESS_TOKEN: z.string().optional(),

  // --- Adaptador de audiencias de ads ---
  META_ADS_AD_ACCOUNT_ID: z.string().optional(),
  META_ADS_ACCESS_TOKEN: z.string().optional(),
  GOOGLE_ADS_CUSTOMER_ID: z.string().optional(),
  GOOGLE_ADS_DEVELOPER_TOKEN: z.string().optional(),
  GOOGLE_ADS_REFRESH_TOKEN: z.string().optional(),

  CORS_ORIGIN: z.string().default("http://localhost:3000"),
});

export const env = loadEnv(schema);
```

Las credenciales de adaptador son `.optional()` a propósito: el servicio debe levantar aunque no
haya cuentas reales configuradas todavía (igual que hoy `engagement-service` levanta aunque
`ANTHROPIC_API_KEY` sea un placeholder). Cada adaptador valida en tiempo de uso, no en el arranque,
si tiene lo que necesita para ese proveedor específico (ver 1.6). **Nunca** pongas un valor default
para una API key o token — solo para configuración no secreta (`EMAIL_PROVIDER`, `CORS_ORIGIN`).

### 1.3 `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
  output   = "./generated/client"
}

datasource db {
  provider = "postgresql"
  url      = env("LEADS_DATABASE_URL")
}

enum LeadSource {
  WEB
  WHATSAPP
  SOCIAL
  MARKETPLACE
  REFERRAL
}

enum LeadStatus {
  NEW
  CONTACTED
  QUALIFIED
  CONVERTED
  DISQUALIFIED
}

enum MarketingChannel {
  EMAIL
  SMS
  WHATSAPP
}

enum DispatchStatus {
  DRAFT
  PENDING_APPROVAL
  APPROVED
  SENT
  FAILED
}

enum AudienceSyncStatus {
  DRAFT
  PENDING_APPROVAL
  APPROVED
  SYNCED
  FAILED
}

model Lead {
  id          String     @id @default(uuid())
  fullName    String
  email       String?
  phone       String?
  company     String?
  source      LeadSource @default(WEB)
  status      LeadStatus @default(NEW)
  notes       String?

  // Consentimiento explícito por canal (Ley 1581 de 2012) — nunca inferido, siempre
  // capturado en el momento y con timestamp verificable. Ver sección de cumplimiento.
  consentEmail       Boolean   @default(false)
  consentEmailAt     DateTime?
  consentSms         Boolean   @default(false)
  consentSmsAt       DateTime?
  consentWhatsapp    Boolean   @default(false)
  consentWhatsappAt  DateTime?
  consentSource      String?   // ej. "web_form:home_hero", "whatsapp_optin"
  consentTextVersion String?   // versión del texto de política de tratamiento de datos aceptado

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  dispatches     MarketingDispatch[]
  audienceMembers AudienceSyncMember[]

  @@map("leads")
  @@index([status])
  @@index([email])
}

// Registro de auditoría de CADA intento de envío de marketing a un lead. El estado
// PENDING_APPROVAL -> APPROVED -> SENT modela estructuralmente el requisito de
// aprobación humana explícita: ningún adaptador pasa un dispatch de PENDING_APPROVAL a
// SENT sin que algo (una persona, vía el panel) lo mueva primero a APPROVED.
model MarketingDispatch {
  id               String           @id @default(uuid())
  leadId           String
  lead             Lead             @relation(fields: [leadId], references: [id])
  channel          MarketingChannel
  provider         String           // ej. "resend", "twilio", "meta_whatsapp_cloud"
  status           DispatchStatus   @default(DRAFT)
  templateKey      String?
  payload          Json?
  approvedBy       String?
  approvedAt       DateTime?
  sentAt           DateTime?
  providerMessageId String?
  errorMessage     String?
  createdAt        DateTime         @default(now())

  @@map("marketing_dispatches")
  @@index([leadId])
  @@index([status])
}

// Sincronización de un SEGMENTO de leads (con consentimiento) hacia una audiencia
// personalizada de Meta Ads / Google Ads. Mismo patrón de aprobación que arriba.
model AudienceSync {
  id             String              @id @default(uuid())
  platform       String              // "meta_ads" | "google_ads"
  audienceName   String
  segmentFilter  Json                // criterio usado para seleccionar los leads (serializado)
  status         AudienceSyncStatus  @default(DRAFT)
  approvedBy     String?
  approvedAt     DateTime?
  syncedAt       DateTime?
  externalAudienceId String?
  errorMessage   String?
  createdAt      DateTime            @default(now())

  members AudienceSyncMember[]

  @@map("audience_syncs")
}

model AudienceSyncMember {
  id             String       @id @default(uuid())
  audienceSyncId String
  audienceSync   AudienceSync @relation(fields: [audienceSyncId], references: [id])
  leadId         String
  lead           Lead         @relation(fields: [leadId], references: [id])

  @@map("audience_sync_members")
  @@unique([audienceSyncId, leadId])
}
```

### 1.4 `src/schema/typeDefs.ts`

Federation v2, sin `@key` — igual que `catalog-service`, este subgrafo no necesita exponer
entidades referenciables desde otros subgrafos en esta fase (no hay join vivo con `Conversation` ni
`Product` todavía; si más adelante se quiere, por ejemplo, "leads originados desde una conversación
escalada", eso se resuelve con un campo `conversationId: ID` de solo referencia, no con una entidad
Federation cruzada — mantén el principio "cero entidades cruzadas innecesarias" que ya sigue el resto
del repo).

```graphql
extend schema
  @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key", "@shareable"])

enum LeadSource {
  WEB
  WHATSAPP
  SOCIAL
  MARKETPLACE
  REFERRAL
}

enum LeadStatus {
  NEW
  CONTACTED
  QUALIFIED
  CONVERTED
  DISQUALIFIED
}

type Lead {
  id: ID!
  fullName: String!
  email: String
  phone: String
  company: String
  source: LeadSource!
  status: LeadStatus!
  notes: String
  consentEmail: Boolean!
  consentEmailAt: String
  consentSms: Boolean!
  consentSmsAt: String
  consentWhatsapp: Boolean!
  consentWhatsappAt: String
  consentSource: String
  createdAt: String!
  updatedAt: String!
}

input CreateLeadInput {
  fullName: String!
  email: String
  phone: String
  company: String
  source: LeadSource!
  notes: String
  consentEmail: Boolean!
  consentSms: Boolean!
  consentWhatsapp: Boolean!
  consentSource: String!
  consentTextVersion: String!
}

input UpdateLeadConsentInput {
  leadId: ID!
  consentEmail: Boolean
  consentSms: Boolean
  consentWhatsapp: Boolean
}

type Query {
  leads(status: LeadStatus, source: LeadSource, search: String): [Lead!]!
  lead(id: ID!): Lead
}

type Mutation {
  createLead(input: CreateLeadInput!): Lead!
  updateLeadStatus(id: ID!, status: LeadStatus!): Lead!
  # Actualiza consentimiento; solo pone en `true` los canales incluidos explícitamente
  # y siempre re-sella `consent<Canal>At` con la hora del servidor — un opt-in no puede
  # tener fecha retroactiva ni ser heredado de otro campo.
  updateLeadConsent(input: UpdateLeadConsentInput!): Lead!
  # Revocación de consentimiento (derecho de habeas data) — SIEMPRE debe existir, sin
  # fricción, independiente de `updateLeadConsent`.
  revokeLeadConsent(leadId: ID!, channel: String!): Lead!
}
```

Nota deliberada: no hay mutación `sendMarketingMessage` ni `launchAdCampaign` en este typeDefs.
Crear `MarketingDispatch`/`AudienceSync` en estado `DRAFT`/`PENDING_APPROVAL` sí es parte del scope
de esta skill (es tubería); la mutación que efectivamente los mueve a `SENT`/`SYNCED` invocando al
proveedor real es la pieza que requiere aprobación humana explícita y credenciales reales — impleméntala
solo cuando el usuario lo pida de forma explícita y confirme que tiene cuentas reales, nunca por
inferencia de esta skill.

### 1.5 `src/resolvers/index.ts` y `src/index.ts`

Sigue el patrón exacto de `catalog-service`: resolvers como funciones planas sobre `prisma`, mapeo de
`DateTime` a `String` ISO en el resolver de tipo (mismo patrón que `Conversation.createdAt` en
`apps/engagement-service/src/resolvers/index.ts`), y `src/index.ts` con `buildSubgraphSchema` +
`startStandaloneServer` igual que `apps/catalog-service/src/index.ts`, escuchando en
`env.LEADS_SERVICE_PORT` (4003).

### 1.6 Patrón de adaptadores (`src/adapters/`)

Ports & adapters: una interfaz TypeScript por tipo de canal, una implementación por proveedor,
selección del proveedor activo por variable de entorno (`EMAIL_PROVIDER`, `MESSAGING_PROVIDER`).
Ningún adaptador se invoca automáticamente al crear un `MarketingDispatch` — crear el registro y
enviarlo son dos pasos distintos y el segundo requiere el dispatch en estado `APPROVED`.

```
src/adapters/
  email/
    types.ts         // interfaz EmailAdapter
    resendAdapter.ts // implementación real, usa EMAIL_API_KEY
    noopAdapter.ts    // usado cuando EMAIL_PROVIDER=none — loguea y no envía nada
    index.ts          // factory: elige adapter según env.EMAIL_PROVIDER
  messaging/
    types.ts          // interfaz MessagingAdapter (sirve para SMS y WhatsApp)
    twilioAdapter.ts
    metaWhatsappCloudAdapter.ts
    noopAdapter.ts
    index.ts
  ads/
    types.ts           // interfaz AdsAudienceAdapter
    metaAdsAdapter.ts
    googleAdsAdapter.ts
    noopAdapter.ts
    index.ts
```

Interfaz de ejemplo (`src/adapters/email/types.ts`):

```ts
export interface EmailAdapter {
  send(input: {
    to: string;
    subject: string;
    html: string;
    leadId: string;
  }): Promise<{ providerMessageId: string }>;
}
```

Proveedor recomendado por canal (documentar, no asumir cuenta real):

- **Email**: Resend o SendGrid o Postmark — cualquiera de los tres tiene una API REST simple con un
  solo header `Authorization: Bearer <API key>`. Recomendado: Resend por simplicidad de setup para un
  equipo chico, pero el adaptador debe poder cambiarse por env var sin tocar código de dominio.
- **SMS / WhatsApp**: Twilio (SMS + WhatsApp vía su Business API) o Meta WhatsApp Business Cloud API
  directamente (sin intermediario, requiere un número verificado en Meta Business Manager y plantillas
  de mensaje pre-aprobadas por Meta si el mensaje es "fuera de la ventana de 24h" — esto es una
  restricción real del proveedor, no una elección de este proyecto). Documenta ambas rutas; el
  `MESSAGING_PROVIDER` env var decide cuál se instancia.
- **Llamadas telefónicas**: fuera de alcance salvo **click-to-call** (un `tel:` link o un botón que
  abra el marcador del asesor humano con el número del lead) — **no** implementes automatización de
  llamadas salientes (IVR, marcado automático); es de menor prioridad y tiene implicaciones regulatorias
  propias (grabación de llamadas, TCPA-equivalentes locales) que están fuera del scope de esta skill.

Cada adaptador real (no el `noop`) debe:
1. Leer sus credenciales solo desde `env.*` (nunca `process.env` directo, nunca un literal).
2. Lanzar un error claro y explícito si `env.EMAIL_PROVIDER === "resend"` pero `env.EMAIL_API_KEY`
   es `undefined` — falla rápido y explícito en vez de silenciosamente no enviar.
3. Nunca loguear el valor de la credencial (usa el logger de `@centinela/config`, y en los logs de
   una request de adaptador imprime metadata — `provider`, `leadId`, `status` — nunca el token).

### 1.7 Adaptador de audiencias de ads (Meta / Google) — patrón de integración, no automatización

Documenta esto como **arquitectura**, no la implementes ejecutando envíos reales:

- **Meta Custom Audiences (Marketing API)**: un segmento de leads con `consentEmail: true` (el email
  es el identificador más común para Custom Audiences) se normaliza (lowercase, trim) y se hashea con
  SHA-256 — Meta exige que la PII viaje hasheada, nunca en texto plano, hacia el endpoint
  `POST /act_{ad_account_id}/customaudiences`. El resultado de la llamada es un `externalAudienceId`
  que se guarda en `AudienceSync.externalAudienceId`. Requiere `META_ADS_AD_ACCOUNT_ID` +
  `META_ADS_ACCESS_TOKEN` (token de un System User de Meta Business Manager con permiso
  `ads_management`) — credenciales reales que el usuario debe generar y proveer, esta skill no las
  asume.
- **Google Ads Customer Match**: mismo principio — el segmento se hashea (SHA-256, normalizado según
  la spec de Google: lowercase, sin espacios) y se sube vía `OfflineUserDataJobService` de la Google
  Ads API. Requiere `GOOGLE_ADS_CUSTOMER_ID`, `GOOGLE_ADS_DEVELOPER_TOKEN` y un
  `GOOGLE_ADS_REFRESH_TOKEN` de una cuenta con acceso a la cuenta de ads — también credenciales reales
  que el usuario debe proveer.
- **Creación de campaña**: documentar únicamente que, una vez existe la audiencia sincronizada
  (`AudienceSync.status = SYNCED`), el siguiente paso posible es llamar al endpoint de creación de
  campaña de la plataforma (`POST /act_{ad_account_id}/campaigns` en Meta, `CampaignService` en
  Google Ads) apuntando a esa audiencia como targeting. **No implementes esa llamada** como parte de
  esta skill — es la acción que gasta presupuesto publicitario real y por lo tanto es exactamente el
  tipo de "gatillo automático" que esta skill no construye. Si se pide explícitamente, trátalo como
  una tarea aparte que requiere confirmación humana explícita de presupuesto, audiencia y creativo
  antes de cada ejecución — nunca la dispares por inferencia de esta skill ni la dejes en un cron/job
  automático.

El adaptador de ads en el código, entonces, se detiene deliberadamente en "sincronizar audiencia"
(`AudienceSyncAdapter.syncAudience(...)`) — no expone un método `launchCampaign` que efectivamente
publique.

## 2. Registrar el subgrafo en el gateway

En `apps/gateway/src/env.ts`, agrega:

```ts
LEADS_SERVICE_URL: z.string().url(),
```

En `apps/gateway/src/index.ts`, agrega una entrada a la lista de subgrafos:

```ts
subgraphs: [
  { name: "catalog", url: env.CATALOG_SERVICE_URL },
  { name: "engagement", url: env.ENGAGEMENT_SERVICE_URL },
  { name: "leads", url: env.LEADS_SERVICE_URL },
],
```

## 3. Infra: Postgres y variables de entorno

### 3.1 `docker/postgres-init/01-create-databases.sh`

Extiende el script existente. Como `leads-service` no necesita búsqueda vectorial, sepáralo del loop
que crea la extensión `vector` para no acoplar su ciclo de vida a esa dependencia:

```bash
#!/bin/bash
set -e

for db in centinela_catalog centinela_engagement; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
    SELECT 'CREATE DATABASE $db' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$db')\gexec
EOSQL
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$db" <<-EOSQL
    CREATE EXTENSION IF NOT EXISTS vector;
EOSQL
done

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
  SELECT 'CREATE DATABASE centinela_leads' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'centinela_leads')\gexec
EOSQL
```

Este script solo corre automáticamente la **primera vez** que se crea el volumen de Postgres
(comportamiento estándar de `docker-entrypoint-initdb.d`). Si el contenedor ya existía antes de
agregar `leads-service`, crea la base manualmente una vez:
`docker exec centinela-postgres psql -U centinela -c "CREATE DATABASE centinela_leads;"` — o baja el
volumen con `docker compose down -v` si estás en desarrollo y no te importa perder los datos de
catalog/engagement sembrados.

### 3.2 `.env.example` (raíz del backend)

Agrega, siguiendo el formato de secciones ya usado en el archivo:

```
# --- leads-service ---
LEADS_DATABASE_URL=postgresql://centinela:centinela@localhost:5432/centinela_leads
LEADS_SERVICE_PORT=4003
LEADS_SERVICE_URL=http://localhost:4003/graphql

# Adaptador de email (Resend/SendGrid/Postmark) — deja EMAIL_PROVIDER=none hasta tener cuenta real
EMAIL_PROVIDER=none
EMAIL_API_KEY=
EMAIL_FROM_ADDRESS=

# Adaptador de SMS/WhatsApp (Twilio o Meta WhatsApp Cloud API)
MESSAGING_PROVIDER=none
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=
META_WHATSAPP_PHONE_NUMBER_ID=
META_WHATSAPP_ACCESS_TOKEN=

# Adaptador de audiencias de ads — solo úsalo con cuenta real y aprobación humana por acción
META_ADS_AD_ACCOUNT_ID=
META_ADS_ACCESS_TOKEN=
GOOGLE_ADS_CUSTOMER_ID=
GOOGLE_ADS_DEVELOPER_TOKEN=
GOOGLE_ADS_REFRESH_TOKEN=
```

Y en `apps/gateway`, `LEADS_SERVICE_URL` ya se agregó arriba junto a `CATALOG_SERVICE_URL` /
`ENGAGEMENT_SERVICE_URL`.

Actualiza también `package.json` de la raíz: el script `dev` corre los tres servicios con
`concurrently`, agrega `leads` a esa lista (`-n catalog,engagement,gateway,leads ... "pnpm --filter
leads-service dev"`), y `db:migrate` / `db:seed` deben incluir `pnpm --filter leads-service
db:migrate` igual que los otros dos.

### 3.3 `Dockerfile`

Copia el `Dockerfile` de `apps/catalog-service` cambiando `catalog-service` por `leads-service` y el
puerto expuesto a `4003` — es una copia mecánica, mismo multi-stage build (`deps` → `build` →
`runtime`).

## 4. Frontend (`centinela-frontend`)

### 4.1 Tipos y cliente

En `src/lib/types.ts`, agrega los tipos `Lead`, `LeadSource`, `LeadStatus` (mismo estilo que
`EscalationTicket` ya definido ahí). En `src/lib/leads.ts` (nuevo archivo, mismo patrón que
`src/lib/inbox.ts`), usa el `graphqlRequest` ya existente en `src/lib/graphql-client.ts`
(`GATEWAY_URL` = `process.env.GATEWAY_URL`, default `http://localhost:4000/graphql`) — no crees un
cliente GraphQL nuevo, todo pasa por el gateway federado:

```ts
import { graphqlRequest } from "./graphql-client";
import type { Lead, LeadStatus, LeadSource } from "./types";

const LEAD_FIELDS = `
  id fullName email phone company source status notes
  consentEmail consentEmailAt consentSms consentSmsAt consentWhatsapp consentWhatsappAt
  createdAt updatedAt
`;

export async function getLeads(filter?: { status?: LeadStatus; source?: LeadSource }): Promise<Lead[]> {
  const data = await graphqlRequest<{ leads: Lead[] }>(
    `query($status: LeadStatus, $source: LeadSource) { leads(status: $status, source: $source) { ${LEAD_FIELDS} } }`,
    filter,
  );
  return data.leads;
}

export async function getLead(id: string): Promise<Lead | null> {
  const data = await graphqlRequest<{ lead: Lead | null }>(
    `query($id: ID!) { lead(id: $id) { ${LEAD_FIELDS} } }`,
    { id },
  );
  return data.lead;
}

export async function createLead(input: {
  fullName: string;
  email?: string;
  phone?: string;
  company?: string;
  source: LeadSource;
  notes?: string;
  consentEmail: boolean;
  consentSms: boolean;
  consentWhatsapp: boolean;
  consentSource: string;
  consentTextVersion: string;
}): Promise<Lead> {
  const data = await graphqlRequest<{ createLead: Lead }>(
    `mutation($input: CreateLeadInput!) { createLead(input: $input) { ${LEAD_FIELDS} } }`,
    { input },
  );
  return data.createLead;
}
```

### 4.2 Formulario de captura (`src/components/leads/LeadCaptureForm.tsx`)

Client component (`"use client"`), estilo `shadcn/ui` ya usado en el proyecto
(`Input`, `Button`, `Card` de `src/components/ui/`). Requisitos no negociables del formulario:

- Un checkbox **por canal** (`Acepto recibir novedades por correo`, `... por SMS`, `... por
  WhatsApp`), **todos sin marcar por defecto** — nunca pre-marques un checkbox de consentimiento de
  marketing, eso invalida el consentimiento bajo la Ley 1581.
- Un link visible a la política de tratamiento de datos (si `contact-info-page` o una página de
  políticas ya existe en el proyecto — hay una skill `policies-page` en
  `centinela-frontend/.claude/skills/policies-page` que puede cubrir esto — enlázala; si no existe
  todavía, usa un placeholder `/politicas-de-tratamiento-de-datos` y dilo explícitamente en un
  comentario).
- El envío llama a un endpoint interno `POST /api/leads` (Next.js Route Handler, mismo patrón que
  `src/app/api/inbox/[ticketId]/resolve/route.ts`), que a su vez llama `createLead` del gateway — no
  llames al gateway directo desde el cliente.
- Al construir el `input` de `createLead`, setea `consentSource` con algo identificable del punto de
  integración (ej. `"web_form:home_hero"`, `"web_form:cotizacion"`) y `consentTextVersion` con una
  constante versionada (ej. `"2026-08-v1"`) — así, si el texto legal cambia, los leads capturados con
  el texto viejo quedan trazables.

Este componente está pensado para ser reutilizable en más de un lugar: la página de inicio, una
futura página de "solicitar cotización", y potencialmente la página de contacto que construye la
skill `contact-info-page` de `centinela-frontend/.claude/skills/contact-info-page` — a la fecha de
escribir esto esa skill puede no existir todavía en el repo (la está construyendo otro agente en
paralelo); si no existe, no falles ni la esperes, simplemente deja el componente genérico y
documenta en el propio código que la página de contacto es un punto de integración futuro.

### 4.3 Panel interno de leads (`src/app/leads/`)

Copia el patrón de `src/app/inbox/` **exactamente**:

- `src/app/leads/page.tsx` — server component, llama `getLeads()`, renderiza un
  `<LeadList leads={leads} />` (nuevo componente en `src/components/leads/LeadList.tsx`, mismo
  formato que `src/components/inbox/TicketList.tsx`: `Card` por lead, `Badge` de estado con un mapa
  `LeadStatus -> variant/label` en español, link a `/leads/{id}`).
- `src/app/leads/[leadId]/page.tsx` — server component, llama `getLead(leadId)`, `notFound()` si no
  existe, muestra los datos del lead y el estado de consentimiento por canal (tres badges o iconos,
  uno por canal, con su timestamp si está otorgado), igual de estructura a
  `src/app/inbox/[ticketId]/page.tsx`.
- Acción de cambio de estado (`src/components/leads/UpdateLeadStatusButton.tsx`, análogo a
  `ResolveTicketButton.tsx`): `"use client"`, `useTransition`, hace `fetch` a un Route Handler
  `POST /api/leads/[leadId]/status` que llama `updateLeadStatus`, luego `router.refresh()`.
- Ruta proxy `src/app/api/leads/route.ts` (POST, crea el lead) y
  `src/app/api/leads/[leadId]/status/route.ts` (POST, actualiza estado) — mismo patrón fino de
  `src/app/api/inbox/[ticketId]/resolve/route.ts`: reciben la request, llaman a la función de
  `src/lib/leads.ts`, devuelven `NextResponse.json(...)`.

No expongas en este panel ningún botón "Enviar campaña" o "Sincronizar a Meta Ads" que dispare un
envío real — el scope de esta skill llega hasta poder **ver** los leads y su estado de consentimiento,
y crear un `MarketingDispatch`/`AudienceSync` en estado `DRAFT`. La UI para aprobar y disparar un
envío real, si se construye, es una pieza aparte y explícitamente gateada por un rol/usuario humano —
no la agregues por inferencia de esta skill.

## 5. Cumplimiento y seguridad — no negociable

- **Nunca hardcodear credenciales de terceros** (API keys de Resend/SendGrid/Twilio/Meta/Google) en
  el código. Siempre por variable de entorno, validadas con zod vía `loadEnv`, igual que
  `ANTHROPIC_API_KEY` en `engagement-service`.
- **Nunca enviar comunicación de marketing sin consentimiento verificable y registrado.** Antes de
  cualquier envío por un canal, el código debe comprobar `lead.consent<Canal> === true` Y que
  `consent<Canal>At` no sea nulo — un booleano `true` sin timestamp no es un consentimiento
  verificable, es un dato corrupto.
- **Nunca ejecutar envíos masivos o campañas pagas de forma automática.** El modelo de datos
  (`MarketingDispatch.status`, `AudienceSync.status`) existe precisamente para forzar un paso
  `PENDING_APPROVAL -> APPROVED` con un `approvedBy` humano antes de que cualquier adaptador real
  pueda pasar a `SENT`/`SYNCED`. No implementes un cron, webhook, o resolver que salte ese paso.
- **Derecho de revocación siempre disponible**: la mutación `revokeLeadConsent` debe existir desde el
  día uno, sin fricción — un lead (o alguien en su nombre) puede pedir dejar de recibir marketing por
  cualquier canal en cualquier momento, y el sistema debe honrarlo de inmediato (poner el booleano en
  `false`; el timestamp de otorgamiento se conserva para trazabilidad histórica, no se borra).
- **El scope de esta skill es infraestructura**: modelo de datos, subgrafo GraphQL, adaptadores con
  credenciales por env var, formulario de captura, panel de leads. **No** es operar campañas reales.
  Ejecutar un envío real, publicar un anuncio real, o gastar presupuesto publicitario real requiere
  credenciales/cuentas reales que el usuario debe proveer explícitamente, y aprobación humana
  explícita antes de cada acción — nunca lo hagas de forma autónoma ni lo dejes automatizado en un
  job programado.

## 6. Checklist de implementación (orden sugerido)

1. `apps/leads-service`: `package.json`, `tsconfig.json`, `src/env.ts`, `prisma/schema.prisma`.
2. `docker/postgres-init/01-create-databases.sh` — agregar `centinela_leads`; si el volumen de
   Postgres ya existe, crear la base manualmente (ver 3.1).
3. `pnpm --filter leads-service db:migrate` (con `LEADS_DATABASE_URL` en `.env`).
4. `src/schema/typeDefs.ts`, `src/resolvers/index.ts`, `src/prisma.ts`, `src/index.ts` — levantar el
   subgrafo standalone en 4003.
5. Adaptadores `noop` primero (para poder probar el flujo completo sin cuentas reales), luego los
   adaptadores reales detrás de sus env vars.
6. `apps/gateway/src/env.ts` + `src/index.ts` — registrar `LEADS_SERVICE_URL` en la lista de
   subgrafos; `root package.json` — agregar `leads-service` a `dev`/`db:migrate`/`db:seed`.
7. `.env.example` (raíz) — agregar todas las variables de la sección 3.2.
8. Frontend: `src/lib/types.ts`, `src/lib/leads.ts`, `LeadCaptureForm`, rutas `src/app/api/leads/*`.
9. Frontend: `src/app/leads/page.tsx`, `src/app/leads/[leadId]/page.tsx`, `LeadList`,
   `UpdateLeadStatusButton`.
10. Verificar el flujo end-to-end sin ninguna credencial real configurada (`*_PROVIDER=none`): crear
    un lead desde el formulario, verlo en `/leads`, cambiar su estado, revocar consentimiento — todo
    debe funcionar sin tocar ningún proveedor externo.
