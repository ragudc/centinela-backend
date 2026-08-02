import { loadEnv } from "@centinela/config";
import { z } from "zod";

const schema = z.object({
  CATALOG_DATABASE_URL: z.string().url(),
  CATALOG_SERVICE_PORT: z.coerce.number().default(4001),
});

export const env = loadEnv(schema);
