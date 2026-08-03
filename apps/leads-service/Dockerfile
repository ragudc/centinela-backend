FROM node:24-alpine AS deps
WORKDIR /workspace
RUN corepack enable
COPY pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/leads-service ./apps/leads-service
RUN pnpm install --frozen-lockfile --filter leads-service...

FROM deps AS build
RUN pnpm --filter leads-service db:generate
RUN pnpm --filter leads-service build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /workspace/apps/leads-service/dist ./dist
COPY --from=build /workspace/apps/leads-service/prisma ./prisma
COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/apps/leads-service/node_modules ./node_modules
EXPOSE 4003
CMD ["node", "dist/index.js"]
