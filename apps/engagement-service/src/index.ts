import Fastify from "fastify";
import cors from "@fastify/cors";
import { ApolloServer } from "@apollo/server";
import { buildSubgraphSchema } from "@apollo/subgraph";
import fastifyApollo, { fastifyApolloDrainPlugin } from "@as-integrations/fastify";
import { createLogger } from "@centinela/config";
import { env } from "./env.js";
import { typeDefs } from "./schema/typeDefs.js";
import { resolvers } from "./resolvers/index.js";
import { registerChatStreamRoute } from "./routes/chatStream.js";

const logger = createLogger("engagement-service");
const fastify = Fastify({ loggerInstance: logger });

const apollo = new ApolloServer({
  schema: buildSubgraphSchema({ typeDefs, resolvers }),
  plugins: [fastifyApolloDrainPlugin(fastify)],
});
await apollo.start();

await fastify.register(cors, { origin: env.CORS_ORIGIN });
await fastify.register(fastifyApollo(apollo));

registerChatStreamRoute(fastify);

fastify.get("/health", async () => ({ status: "ok" }));

await fastify.listen({ port: env.ENGAGEMENT_SERVICE_PORT });
logger.info(`engagement-service ready at http://localhost:${env.ENGAGEMENT_SERVICE_PORT}`);
