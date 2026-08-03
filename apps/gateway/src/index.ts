import http from "node:http";
import express from "express";
import cors from "cors";
import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@apollo/server/express4";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";
import { ApolloGateway, IntrospectAndCompose } from "@apollo/gateway";
import { createLogger } from "@centinela/config";
import { env } from "./env.js";

const logger = createLogger("gateway");

const gateway = new ApolloGateway({
  supergraphSdl: new IntrospectAndCompose({
    subgraphs: [
      { name: "catalog", url: env.CATALOG_SERVICE_URL },
      { name: "engagement", url: env.ENGAGEMENT_SERVICE_URL },
      { name: "leads", url: env.LEADS_SERVICE_URL },
    ],
    // Subgraphs may still be starting up — retry instead of failing composition immediately.
    pollIntervalInMs: 5000,
  }),
});

const app = express();
const httpServer = http.createServer(app);

const server = new ApolloServer({
  gateway,
  plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
});

await server.start();

app.use(
  "/graphql",
  cors({ origin: env.CORS_ORIGIN }),
  express.json(),
  expressMiddleware(server, { context: async () => ({}) }),
);

app.get("/health", (_req, res) => res.json({ status: "ok" }));

await new Promise<void>((resolve) => httpServer.listen({ port: env.GATEWAY_PORT }, resolve));
logger.info(`gateway ready at http://localhost:${env.GATEWAY_PORT}/graphql`);
