---
name: start-backend
description: Levanta la base de datos Postgres en Docker y los 4 microservicios del backend de Centinela Dental (gateway :4000, catalog :4001, engagement :4002, leads :4003) — usar cuando el stack backend esté apagado o los puertos no respondan.
---

## Objetivo

Levantar el stack completo del backend de Centinela Dental en localhost:
- Postgres (pgvector) via Docker
- catalog-service :4001
- engagement-service :4002
- leads-service :4003
- gateway :4000

## Pasos a ejecutar (en orden)

### 1. Verificar Docker

Comprueba que Docker Desktop esté corriendo:

```bash
docker info 2>&1 | head -3
```

Si falla, indica al usuario que abra Docker Desktop manualmente y espera a que esté listo antes de continuar.

### 2. Verificar estado actual de los puertos

Antes de iniciar, detecta qué servicios ya están corriendo para no duplicarlos:

```bash
for port in 4000 4001 4002 4003; do
  result=$(netstat -ano | grep ":${port} " | grep LISTENING | head -1)
  if [ -n "$result" ]; then
    pid=$(echo $result | awk '{print $5}')
    echo "Port $port: ALREADY RUNNING (PID $pid)"
  else
    echo "Port $port: stopped"
  fi
done
```

### 3. Levantar Postgres

```bash
cd "D:/Roberto 2026/Work/rutan/centinela-backend" && docker compose up -d 2>&1
```

Espera a que el contenedor esté healthy:

```bash
docker ps --filter "name=centinela-postgres" --format "{{.Status}}"
```

Si el contenedor dice `healthy`, continúa. Si no, espera hasta 30 segundos con reintentos.

### 4. Verificar bases de datos

Confirma que las 3 bases de datos existen:

```bash
docker exec centinela-postgres psql -U centinela -c "\l" 2>&1 | grep -E "centinela_(catalog|engagement|leads)"
```

Si faltan bases de datos, créalas y aplica extensiones siguiendo la lógica del script
`docker/postgres-init/01-create-databases.sh` del repo.

### 5. Iniciar los microservicios que están detenidos

Para cada servicio que **no** estaba ya corriendo (según el paso 2), inícialo en background
**sourciando el .env raíz** para que `loadEnv()` encuentre las variables:

```bash
# catalog-service (si puerto 4001 no estaba corriendo)
set -a && source "D:/Roberto 2026/Work/rutan/centinela-backend/.env" && set +a && \
  cd "D:/Roberto 2026/Work/rutan/centinela-backend/apps/catalog-service" && \
  npx tsx src/index.ts >> /tmp/centinela-catalog.log 2>&1 &
echo "catalog PID: $!"

# engagement-service (si puerto 4002 no estaba corriendo)
set -a && source "D:/Roberto 2026/Work/rutan/centinela-backend/.env" && set +a && \
  cd "D:/Roberto 2026/Work/rutan/centinela-backend/apps/engagement-service" && \
  npx tsx src/index.ts >> /tmp/centinela-engagement.log 2>&1 &
echo "engagement PID: $!"

# leads-service (si puerto 4003 no estaba corriendo)
set -a && source "D:/Roberto 2026/Work/rutan/centinela-backend/.env" && set +a && \
  cd "D:/Roberto 2026/Work/rutan/centinela-backend/apps/leads-service" && \
  npx tsx src/index.ts >> /tmp/centinela-leads.log 2>&1 &
echo "leads PID: $!"

# gateway (si puerto 4000 no estaba corriendo)
set -a && source "D:/Roberto 2026/Work/rutan/centinela-backend/.env" && set +a && \
  cd "D:/Roberto 2026/Work/rutan/centinela-backend/apps/gateway" && \
  npx tsx src/index.ts >> /tmp/centinela-gateway.log 2>&1 &
echo "gateway PID: $!"
```

Espera 8 segundos para que los servicios terminen de arrancar.

### 6. Validar que todos los puertos responden

```bash
for port in 4000 4001 4002 4003; do
  code=$(curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:${port}/graphql \
    -H "Content-Type: application/json" -d '{"query":"{ __typename }"}' 2>/dev/null)
  echo "Port $port: HTTP $code"
done
```

Todos deben devolver `200`. Si alguno falla, muestra el tail de su log (`/tmp/centinela-<service>.log`) para diagnosticar.

### 7. Reportar estado final

Muestra una tabla con el estado de cada servicio:

| Servicio | Puerto | Status |
|---|---|---|
| gateway | :4000 | ✅/❌ |
| catalog-service | :4001 | ✅/❌ |
| engagement-service | :4002 | ✅/❌ |
| leads-service | :4003 | ✅/❌ |
| Postgres (Docker) | :5432 | ✅/❌ |

## Notas importantes

- **El .env raíz** está en `D:/Roberto 2026/Work/rutan/centinela-backend/.env`. Siempre hay que
  sourcearlo antes de iniciar cualquier servicio porque `loadEnv()` de `packages/config` lee
  `process.env` directamente sin cargar archivos .env.
- **pnpm** no está en PATH en este entorno — usar `npx pnpm` o `npx tsx` directamente.
- **Windows taskkill**: Para matar procesos en Windows usar `cmd //c "taskkill /PID <pid> /F"`.
- **Puerto ya en uso**: Si un puerto está ocupado por un proceso zombie, matar con
  `cmd //c "taskkill /PID <pid> /F"` antes de reiniciar el servicio.
- Los logs de cada servicio quedan en `/tmp/centinela-<service>.log`.
