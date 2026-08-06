---
name: business-hours
description: Siembra (o re-siembra) el documento de horarios de atención de Centinela Dental en la base de conocimiento RAG del engagement-service — usar cuando se modifique seed/policies/business-hours.md o cuando la política no aparezca en las respuestas del asistente.
---

## Objetivo

Embebe (o actualiza) el documento `seed/policies/business-hours.md` en la tabla
`knowledge_chunks` de `centinela_engagement` para que el asistente virtual pueda
responder preguntas sobre horarios, canales de atención y corte de pedidos.

El seed del engagement-service re-siembra **todos** los documentos de política
y productos en una sola pasada — no hay un seed selectivo por archivo.

## Pasos a ejecutar (en orden)

### 1. Verificar que Postgres está corriendo

```bash
docker ps --filter "name=centinela-postgres" --format "{{.Status}}"
```

Si no aparece `healthy` o no hay output, levantar la infra primero:

```bash
cd "D:/Roberto 2026/Work/rutan/centinela-backend" && docker compose up -d
```

Esperar hasta que el contenedor esté `healthy` antes de continuar.

### 2. Verificar que catalog-service está corriendo en :4001

El seed del engagement-service llama a `catalog-service` para obtener los productos
que también se embeben. Si no está corriendo, el seed fallará.

```bash
curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:4001/graphql \
  -H "Content-Type: application/json" -d '{"query":"{ __typename }"}'
```

Debe devolver `200`. Si no, iniciar catalog-service:

```bash
set -a && source "D:/Roberto 2026/Work/rutan/centinela-backend/.env" && set +a && \
  cd "D:/Roberto 2026/Work/rutan/centinela-backend/apps/catalog-service" && \
  npx tsx src/index.ts >> /tmp/centinela-catalog.log 2>&1 &
```

Esperar 5 segundos y volver a verificar el puerto.

### 3. Ejecutar el seed del engagement-service

```bash
set -a && source "D:/Roberto 2026/Work/rutan/centinela-backend/.env" && set +a && \
  cd "D:/Roberto 2026/Work/rutan/centinela-backend/apps/engagement-service" && \
  npx tsx seed/seed.ts
```

El seed imprime progreso por stdout. Esperar hasta ver:

```
Knowledge base seed complete.
```

### 4. Verificar que el chunk fue insertado

```bash
docker exec centinela-postgres psql -U centinela -d centinela_engagement \
  -c "SELECT title, type FROM knowledge_documents WHERE \"sourceRef\" = 'business-hours.md';"
```

Debe devolver una fila con `title = 'Horarios de Atención'` y `type = POLICY`.

También verificar que existen chunks con embedding:

```bash
docker exec centinela-postgres psql -U centinela -d centinela_engagement \
  -c "SELECT COUNT(*) FROM knowledge_chunks kc JOIN knowledge_documents kd ON kc.\"documentId\" = kd.id WHERE kd.\"sourceRef\" = 'business-hours.md';"
```

Debe devolver al menos `1`.

### 5. Reportar resultado

Mostrar al usuario:

| Documento | Chunks insertados | Estado |
|---|---|---|
| business-hours.md | N | ✅/❌ |

## Notas importantes

- El seed usa `upsert` para `KnowledgeDocument` — re-ejecutarlo es idempotente.
  Los chunks se borran y re-insertan en cada corrida (`deleteMany` + insert).
- El modelo de embedding (`Xenova/all-MiniLM-L6-v2`) se descarga automáticamente
  en la primera ejecución (~90 MB). Las corridas subsiguientes usan caché local.
- `pnpm` no está en PATH en este entorno — usar `npx tsx` directamente.
- Siempre sourcear el `.env` raíz antes de correr el seed para que `loadEnv()`
  encuentre `ENGAGEMENT_DATABASE_URL` y `CATALOG_SERVICE_URL`.
