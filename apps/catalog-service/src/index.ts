import { buildSubgraphSchema } from "@apollo/subgraph";
import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { createLogger } from "@centinela/config";
import { env } from "./env.js";
import { typeDefs } from "./schema/typeDefs.js";
import { resolvers } from "./resolvers/index.js";

const logger = createLogger("catalog-service");

const server = new ApolloServer({
  schema: buildSubgraphSchema({ typeDefs, resolvers }),
});

const { url } = await startStandaloneServer(server, {
  listen: { port: env.CATALOG_SERVICE_PORT },
  context: async () => ({}),
});

logger.info(`catalog-service ready at ${url}`);
