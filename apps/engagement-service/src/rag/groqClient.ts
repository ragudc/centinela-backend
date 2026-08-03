import Groq from "groq-sdk";
import type Anthropic from "@anthropic-ai/sdk";
import { env } from "../env.js";

// Free-tier real LLM call (see chatTurn.ts for the mock fallback when this isn't configured
// or a request fails). null when GROQ_API_KEY isn't set — callers must check before use.
export const groq = env.GROQ_API_KEY ? new Groq({ apiKey: env.GROQ_API_KEY }) : null;

export const GROQ_MODEL = env.GROQ_MODEL;

// Anthropic's `input_schema` and Groq's (OpenAI-shaped) `function.parameters` are both plain
// JSON Schema, so the tool definitions in tools.ts double as the source of truth for both.
export function toGroqTools(tools: Anthropic.Tool[]): Groq.Chat.Completions.ChatCompletionTool[] {
  return tools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.input_schema as Record<string, unknown>,
    },
  }));
}
