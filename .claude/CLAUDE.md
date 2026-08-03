# Centinela Dental — Backend

Microservicios GraphQL federados para la tienda B2B y el asistente de atención de
**Centinela Dental**, distribuidor autorizado de FGM Dental Group en Colombia. Monorepo pnpm,
Node ≥20 (usar Node 24 en desarrollo), TypeScript en todos los servicios.

Documentación de arquitectura, referencia de API y resumen ejecutivo en `artifacts/*.md` — este
archivo es guía operativa para trabajar en el repo, no un sustituto de esos documentos.

## Topología

Apollo Federation v2 compone tres subgrafos independientes en un único gateway. Cada servicio es
dueño de su propia base de datos; no hay joins directos entre servicios.

| Servicio | Puerto | Responsabilidad | DB |
|---|---|---|---|
| `apps/gateway` | 4000 | Apollo Gateway (`IntrospectAndCompose`), sin estado propio | — |
| `apps/catalog-service` | 4001 | Productos y categorías (Apollo standalone + Prisma) | `centinela_catalog` |
| `apps/engagement-service` | 4002 | Subgrafo Apollo en `/graphql` + SSE cruda en `/chat/stream` (host Fastify). RAG + escalaciones | `centinela_engagement` (+ pgvector) |
| `apps/leads-service` | 4003 | Captura de leads con consentimiento por canal | `centinela_leads` |

Un único contenedor Postgres (`pgvector/pgvector:pg16`), tres bases de datos separadas.

## Comandos

```bash
pnpm install
pnpm infra:up          # docker compose up -d (Postgres + pgvector)
pnpm db:migrate         # migra los 3 servicios
pnpm db:seed            # siembra catalog-service + engagement-service
pnpm dev                # levanta los 4 servicios en paralelo (concurrently)
pnpm build              # build de todos los workspaces
```

`leads-service` no tiene seed propio — sus datos se crean vía la mutation `createLead` desde el
frontend. Cada servicio también corre solo con `pnpm --filter <servicio> dev`.

Endpoint principal: `http://localhost:4000/graphql` (Apollo Sandbox habilitado). Cada servicio
expone `/health`.

## Variables de entorno

Ver `.env.example` para la lista completa. Grupos relevantes:

- `*_DATABASE_URL`, `*_SERVICE_PORT`, `*_SERVICE_URL` — uno por servicio, nunca compartidos.
- `ANTHROPIC_BASE_URL` / `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` — proxy de Smart Ranks (el mismo
  que usa Claude Code), consumido solo por `engagement-service` vía `@anthropic-ai/sdk`. Nunca
  hardcodear la URL del proxy en código; siempre leer del env.
- `EMAIL_PROVIDER` / `MESSAGING_PROVIDER` / `META_ADS_*` / `GOOGLE_ADS_*` — adaptadores de
  `leads-service`, todos `none`/vacíos por defecto (ver sección de convenciones).
- `CORS_ORIGIN` — debe cubrir tanto el gateway como `/chat/stream` (el SSE evita el gateway).

Todos los servicios leen su configuración exclusivamente vía `loadEnv()` de `packages/config` —
nunca `process.env` directo fuera de ese helper.

## Convenciones del repo

- **Prisma `output` explícito por servicio.** Cada `schema.prisma` declara su propio
  `generator client { output = "./generated/client" }`. Si dos servicios comparten versión de
  `@prisma/client`, pnpm los resuelve al mismo directorio físico en el store y uno sobrescribe al
  otro en silencio — el `output` por servicio es obligatorio, no estilístico.
- **`loadEnv(schema)` / `createLogger(service)` de `packages/config`** son el único punto de
  entrada a variables de entorno y logging estructurado (pino). No leer `process.env` ni
  instanciar loggers sueltos en otro lugar.
- **Cero entidades cruzadas en Federation.** Ningún subgrafo declara `@key` ni resuelve
  referencias de otro subgrafo — es una decisión deliberada, no una limitación temporal. Cuando un
  servicio necesita datos "de otro dominio" (p. ej. `engagement-service` recomendando un
  producto), se denormaliza el dato necesario (`sku`/`name`/`priceCOP`) en el payload en vez de
  añadir un reference resolver. Si una feature nueva realmente requiere un join vivo entre
  servicios, es una decisión de arquitectura a discutir explícitamente, no a resolver con un
  `@key` puntual.
- **Fechas en GraphQL.** Los campos de fecha (`createdAt`, `updatedAt`, `consentEmailAt`, etc.) se
  exponen como `String!` y necesitan resolver explícito a `.toISOString()` — la serialización
  default de Prisma `Date` → GraphQL `String` no produce ISO 8601. Seguir el mismo patrón en
  cualquier modelo nuevo con campos de fecha.
- **Adaptadores de leads son infraestructura, no gatillo.** `EMAIL_PROVIDER`/`MESSAGING_PROVIDER`
  en `none` por defecto; `MarketingDispatch`/`AudienceSync` nacen en `DRAFT` y no existe mutation
  GraphQL que dispare un envío real o una campaña paga. No añadir una mutation de "enviar" sin
  aprobación explícita del negocio — es una restricción de cumplimiento (Ley 1581 de 2012), no un
  TODO pendiente.
- **`IntrospectAndCompose` en el gateway es solo para desarrollo local.** No recomendado por
  Apollo en producción; el camino de salida documentado es `rover supergraph compose` contra un
  `supergraph.yaml` estático.
- **Chat en vivo no es GraphQL.** `/chat/stream` es una ruta SSE cruda en `engagement-service`,
  fuera del gateway — un stream de texto no encaja en una sola respuesta GraphQL. Mantener esa
  separación si se añade streaming en otro flujo.
- Todos los datos de producto y contenido de políticas son originales (no scrapeados ni
  hotlinkeados desde sitios reales de terceros); mantener esa práctica en cualquier dato nuevo que
  se agregue al catálogo o a la base de conocimiento.

## Gotchas conocidos

- Generar el cliente Prisma de un servicio sin `output` propio puede pisar el de otro servicio en
  el store de pnpm — síntoma: tipos de Prisma que no corresponden al modelo esperado.
- pgvector no tiene tipo nativo en Prisma: `embedding` se tipa `Unsupported("vector(384)")` y la
  búsqueda KNN se hace con `$queryRaw` (operador `<=>`).
- Pasar un `loggerInstance` concreto a `Fastify()` infiere un tipo de logger más específico que el
  `FastifyInstance` genérico que otras funciones puedan esperar — si una función necesita recibir
  la instancia de Fastify, hacerla genérica sobre el tipo de `Logger` en vez de anotar un tipo fijo.
- `pnpm dev` puede lanzar `EMFILE: too many open files` de forma transitoria tras varios reinicios
  seguidos en este entorno — un `kill -9` de los procesos colgados + reinicio limpio lo resuelve.
