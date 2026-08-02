import Anthropic from "@anthropic-ai/sdk";
import { env } from "../env.js";

// Same Smart Ranks proxy Claude Code itself uses — see ANTHROPIC_BASE_URL in .env.
// Never hardcode the proxy URL here; it must come from env.
export const anthropic = new Anthropic({
  apiKey: env.ANTHROPIC_API_KEY,
  baseURL: env.ANTHROPIC_BASE_URL,
});

export const ANTHROPIC_MODEL = env.ANTHROPIC_MODEL;
