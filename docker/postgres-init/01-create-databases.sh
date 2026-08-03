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

# leads-service doesn't do vector search, so it's kept out of the loop above to avoid
# coupling its lifecycle to the vector extension.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
  SELECT 'CREATE DATABASE centinela_leads' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'centinela_leads')\gexec
EOSQL

# Dedicated shadow DB for engagement-service's `prisma migrate dev` — Prisma's throwaway
# per-migration shadow DB never gets `CREATE EXTENSION vector`, so a persistent one with the
# extension pre-installed is required instead (see ENGAGEMENT_SHADOW_DATABASE_URL). The extension
# lives in its own "extensions" schema (not "public") because every `migrate dev` run does
# `DROP SCHEMA public CASCADE` on the shadow DB, which would silently drop the extension too if it
# were installed in "public".
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
  SELECT 'CREATE DATABASE centinela_engagement_shadow' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'centinela_engagement_shadow')\gexec
EOSQL
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "centinela_engagement_shadow" <<-EOSQL
  CREATE SCHEMA IF NOT EXISTS extensions;
  CREATE EXTENSION IF NOT EXISTS vector SCHEMA extensions;
EOSQL
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" <<-EOSQL
  ALTER DATABASE centinela_engagement_shadow SET search_path TO public, extensions;
EOSQL
