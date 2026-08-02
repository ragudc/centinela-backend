FROM node:24-alpine AS deps
WORKDIR /workspace
RUN corepack enable
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/catalog-service ./apps/catalog-service
RUN pnpm install --frozen-lockfile --filter catalog-service...

FROM deps AS build
RUN pnpm --filter catalog-service db:generate
RUN pnpm --filter catalog-service build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /workspace/apps/catalog-service/dist ./dist
COPY --from=build /workspace/apps/catalog-service/prisma ./prisma
COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/apps/catalog-service/node_modules ./node_modules
EXPOSE 4001
CMD ["node", "dist/index.js"]
