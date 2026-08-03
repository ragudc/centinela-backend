import { loadEnv } from "@centinela/config";
import { z } from "zod";

const schema = z.object({
  ENGAGEMENT_DATABASE_URL: z.string().url(),
  ENGAGEMENT_SERVICE_PORT: z.coerce.number().default(4002),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  ANTHROPIC_BASE_URL: z.string().url(),
  ANTHROPIC_API_KEY: z.string().min(1),
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-5"),
  // z.coerce.boolean() is Boolean(value) under the hood — Boolean("false") is `true`
  // (any non-empty string is truthy), so ANTHROPIC_MOCK=false in .env silently never
  // disabled mock mode. Only the literal string "true" should turn it on.
  ANTHROPIC_MOCK: z
    .string()
    .optional()
    .default("false")
    .transform((value) => value.toLowerCase() === "true"),
  // Empty string in .env (unset) must resolve to undefined, not "" — z.string().optional()
  // alone only skips validation when the key is absent, not when it's present-but-empty.
  GROQ_API_KEY: z
    .string()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  // llama-3.3-70b-versatile frequently emits malformed tool calls (plain-text
  // `<function=...>` instead of the structured protocol), which Groq rejects with a 400 —
  // gpt-oss-120b was reliable in testing for both plain replies and recommend_product /
  // escalate_to_human tool calls.
  GROQ_MODEL: z.string().default("openai/gpt-oss-120b"),
  BRAND_NAME: z.string().default("Centinela Dental"),
});

export const env = loadEnv(schema);
