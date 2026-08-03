import type { Message, Prisma } from "../../prisma/generated/client/index.js";
import { prisma } from "../prisma.js";
import { env } from "../env.js";
import { embedText } from "./embeddings.js";
import { retrieveRelevantChunks } from "./retrieval.js";
import { buildSystemPrompt } from "./promptBuilder.js";
import { streamMockCompletion } from "./mockCompletion.js";
import { streamGroqCompletion } from "./groqCompletion.js";

const RECENT_MESSAGES_LIMIT = 10;
const RETRIEVED_CHUNKS_LIMIT = 5;

export interface ProductRecommendationResult {
  sku: string;
  name: string | null;
  priceCOP: number | null;
  reason: string;
}

export interface ChatTurnEvents {
  onDelta?: (text: string) => void;
  onRecommendation?: (recommendation: ProductRecommendationResult) => void;
  onEscalation?: (reason: string) => void;
}

async function lookupProductMetadata(sku: string) {
  const chunk = await prisma.knowledgeChunk.findFirst({
    where: { document: { type: "PRODUCT" }, metadata: { path: ["sku"], equals: sku } },
  });
  const metadata = chunk?.metadata as { name?: string; priceCOP?: number } | null;
  return { name: metadata?.name ?? null, priceCOP: metadata?.priceCOP ?? null };
}

export async function runChatTurn(
  conversationId: string,
  userText: string,
  events: ChatTurnEvents = {},
): Promise<Message> {
  await prisma.message.create({
    data: { conversationId, role: "USER", content: userText },
  });

  const queryEmbedding = await embedText(userText);
  const retrievedChunks = await retrieveRelevantChunks(queryEmbedding, RETRIEVED_CHUNKS_LIMIT);
  const systemPrompt = buildSystemPrompt(env.BRAND_NAME, retrievedChunks);

  const history = await prisma.message.findMany({
    where: { conversationId, role: { in: ["USER", "ASSISTANT"] } },
    orderBy: { createdAt: "desc" },
    take: RECENT_MESSAGES_LIMIT,
  });
  const orderedHistory = history.reverse();

  let assistantText: string;
  let toolCallLog: Array<{ name: string; input: Prisma.InputJsonValue }>;
  let tokenUsage: { inputTokens: number; outputTokens: number } | null;

  if (env.ANTHROPIC_MOCK) {
    // Explicit opt-out of any network call — canned reply grounded in the same retrieved
    // chunks, so the rest of the pipeline (tool-call side effects, SSE streaming) still runs.
    const mockResult = await streamMockCompletion(userText, retrievedChunks, (delta) =>
      events.onDelta?.(delta),
    );
    assistantText = mockResult.text.trim();
    toolCallLog = mockResult.toolCalls;
    tokenUsage = null;
  } else {
    const groqMessages = orderedHistory.map((message) => ({
      role: message.role === "USER" ? ("user" as const) : ("assistant" as const),
      content: message.content,
    }));

    try {
      // Free real-LLM path (see docs/architecture — Groq replaces the paid Claude call by
      // default; ANTHROPIC_API_KEY/claudeClient.ts stays available for when there's credit).
      const groqResult = await streamGroqCompletion(systemPrompt, groqMessages, (delta) =>
        events.onDelta?.(delta),
      );
      assistantText = groqResult.text;
      toolCallLog = groqResult.toolCalls as Array<{ name: string; input: Prisma.InputJsonValue }>;
      tokenUsage = null;
    } catch (error) {
      // Missing/invalid GROQ_API_KEY, rate limit, or network failure — fall back to the same
      // mock used when ANTHROPIC_MOCK=true instead of surfacing an SSE error event.
      console.warn(
        "[chatTurn] Groq completion failed, falling back to mock:",
        error instanceof Error ? error.message : error,
      );
      const mockResult = await streamMockCompletion(userText, retrievedChunks, (delta) =>
        events.onDelta?.(delta),
      );
      assistantText = mockResult.text.trim();
      toolCallLog = mockResult.toolCalls;
      tokenUsage = null;
    }
  }

  let conversationStatusUpdate: "ESCALATED" | undefined;

  for (const call of toolCallLog) {
    if (call.name === "recommend_product") {
      const input = call.input as { sku: string; reason: string };
      const productMeta = await lookupProductMetadata(input.sku);
      events.onRecommendation?.({
        sku: input.sku,
        name: productMeta.name,
        priceCOP: productMeta.priceCOP,
        reason: input.reason,
      });
    }

    if (call.name === "escalate_to_human") {
      const input = call.input as { reason: string };
      conversationStatusUpdate = "ESCALATED";
      await prisma.escalationTicket.create({
        data: { conversationId, reason: input.reason },
      });
      events.onEscalation?.(input.reason);
    }
  }

  if (conversationStatusUpdate) {
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { status: conversationStatusUpdate },
    });
  }

  const assistantMessage = await prisma.message.create({
    data: {
      conversationId,
      role: "ASSISTANT",
      content: assistantText || "(sin respuesta de texto — ver acciones registradas)",
      citedChunkIds: retrievedChunks.map((chunk) => chunk.id),
      toolCalls: toolCallLog.length > 0 ? toolCallLog : undefined,
      tokenUsage: tokenUsage ?? undefined,
    },
  });

  return assistantMessage;
}
