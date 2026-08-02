import { loadEnv } from "@centinela/config";
import { z } from "zod";

const schema = z.object({
  ENGAGEMENT_DATABASE_URL: z.string().url(),
  ENGAGEMENT_SERVICE_PORT: z.coerce.number().default(4002),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  ANTHROPIC_BASE_URL: z.string().url(),
  ANTHROPIC_API_KEY: z.string().min(1),
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-5"),
  BRAND_NAME: z.string().default("Centinela Dental"),
});

export const env = loadEnv(schema);
