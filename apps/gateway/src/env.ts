import { loadEnv } from "@centinela/config";
import { z } from "zod";

const schema = z.object({
  GATEWAY_PORT: z.coerce.number().default(4000),
  CATALOG_SERVICE_URL: z.string().url(),
  ENGAGEMENT_SERVICE_URL: z.string().url(),
  LEADS_SERVICE_URL: z.string().url(),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
});

export const env = loadEnv(schema);
