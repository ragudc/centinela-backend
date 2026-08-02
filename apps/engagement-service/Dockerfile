FROM node:24-alpine AS deps
WORKDIR /workspace
RUN corepack enable
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/engagement-service ./apps/engagement-service
RUN pnpm install --frozen-lockfile --filter engagement-service...

FROM deps AS build
RUN pnpm --filter engagement-service db:generate
RUN pnpm --filter engagement-service build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /workspace/apps/engagement-service/dist ./dist
COPY --from=build /workspace/apps/engagement-service/prisma ./prisma
COPY --from=build /workspace/apps/engagement-service/seed/policies ./seed/policies
COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/apps/engagement-service/node_modules ./node_modules
EXPOSE 4002
CMD ["node", "dist/index.js"]
