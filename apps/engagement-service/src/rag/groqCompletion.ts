import type Groq from "groq-sdk";
import { groq, GROQ_MODEL, toGroqTools } from "./groqClient.js";
import { chatTools } from "./tools.js";

export interface GroqToolCall {
  name: string;
  input: unknown;
}

export interface GroqCompletionResult {
  text: string;
  toolCalls: GroqToolCall[];
}

interface ToolCallAccumulator {
  name: string;
  argumentsJson: string;
}

export async function streamGroqCompletion(
  systemPrompt: string,
  history: Array<{ role: "user" | "assistant"; content: string }>,
  onDelta: (text: string) => void,
): Promise<GroqCompletionResult> {
  if (!groq) {
    throw new Error("GROQ_API_KEY is not configured");
  }

  const stream = await groq.chat.completions.create({
    model: GROQ_MODEL,
    max_tokens: 1024,
    messages: [{ role: "system", content: systemPrompt }, ...history],
    tools: toGroqTools(chatTools),
    stream: true,
  });

  let text = "";
  const toolCallsByIndex: Record<number, ToolCallAccumulator> = {};

  for await (const chunk of stream as AsyncIterable<Groq.Chat.Completions.ChatCompletionChunk>) {
    const delta = chunk.choices[0]?.delta;
    if (delta?.content) {
      text += delta.content;
      onDelta(delta.content);
    }
    for (const toolCallDelta of delta?.tool_calls ?? []) {
      const acc = (toolCallsByIndex[toolCallDelta.index] ??= { name: "", argumentsJson: "" });
      if (toolCallDelta.function?.name) acc.name = toolCallDelta.function.name;
      if (toolCallDelta.function?.arguments) acc.argumentsJson += toolCallDelta.function.arguments;
    }
  }

  const toolCalls: GroqToolCall[] = Object.values(toolCallsByIndex).map((acc) => {
    // Groq (like any tool-calling LLM) doesn't guarantee valid JSON in streamed arguments —
    // an empty/malformed payload becomes {} rather than throwing and losing the whole turn.
    let input: unknown = {};
    try {
      input = acc.argumentsJson ? JSON.parse(acc.argumentsJson) : {};
    } catch {
      input = {};
    }
    return { name: acc.name, input };
  });

  return { text: text.trim(), toolCalls };
}
