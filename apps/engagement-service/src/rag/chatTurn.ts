import type { Message } from "../../prisma/generated/client/index.js";
import { prisma } from "../prisma.js";
import { env } from "../env.js";
import { anthropic, ANTHROPIC_MODEL } from "./claudeClient.js";
import { embedText } from "./embeddings.js";
import { retrieveRelevantChunks } from "./retrieval.js";
import { buildSystemPrompt } from "./promptBuilder.js";
import { chatTools } from "./tools.js";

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

  const stream = anthropic.messages.stream({
    model: ANTHROPIC_MODEL,
    max_tokens: 1024,
    system: systemPrompt,
    tools: chatTools,
    messages: orderedHistory.map((message) => ({
      role: message.role === "USER" ? "user" : "assistant",
      content: message.content,
    })),
  });

  stream.on("text", (delta) => events.onDelta?.(delta));

  const finalMessage = await stream.finalMessage();

  const textBlocks = finalMessage.content.filter((block) => block.type === "text");
  const toolUseBlocks = finalMessage.content.filter((block) => block.type === "tool_use");
  const assistantText = textBlocks.map((block) => block.text).join("\n").trim();

  let conversationStatusUpdate: "ESCALATED" | undefined;
  const toolCallLog: Array<{ name: string; input: unknown }> = [];

  for (const block of toolUseBlocks) {
    toolCallLog.push({ name: block.name, input: block.input });

    if (block.name === "recommend_product") {
      const input = block.input as { sku: string; reason: string };
      const productMeta = await lookupProductMetadata(input.sku);
      events.onRecommendation?.({
        sku: input.sku,
        name: productMeta.name,
        priceCOP: productMeta.priceCOP,
        reason: input.reason,
      });
    }

    if (block.name === "escalate_to_human") {
      const input = block.input as { reason: string };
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
      tokenUsage: {
        inputTokens: finalMessage.usage.input_tokens,
        outputTokens: finalMessage.usage.output_tokens,
      },
    },
  });

  return assistantMessage;
}
