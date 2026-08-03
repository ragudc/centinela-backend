import type { Prisma } from "../../prisma/generated/client/index.js";
import type { RetrievedChunk } from "./retrieval.js";

export interface MockToolCall {
  name: "recommend_product" | "escalate_to_human";
  input: Prisma.InputJsonValue;
}

export interface MockCompletionResult {
  text: string;
  toolCalls: MockToolCall[];
}

const ESCALATION_KEYWORDS = ["hablar con alguien", "asesor humano", "persona real", "un humano", "agente humano"];

// Retrieval always includes each type's own top-K (see retrieveRelevantChunks), so a product
// chunk is *present* for nearly every query even when irrelevant — cosine distance is the only
// signal left to tell "this actually answers the question" from "this is just the least-bad
// product in the corpus". Calibrated against real query/chunk pairs: genuine matches (SKU
// lookups, category questions) land under ~0.65; unrelated queries ("hola", policy questions)
// only clear that bar by coincidence.
const RELEVANCE_THRESHOLD = 0.65;

function chunkMetadata(chunk: RetrievedChunk) {
  return chunk.metadata as { sku?: string; name?: string; priceCOP?: number } | null;
}

// Deterministic stand-in for the real Claude call: grounds a canned reply in the same
// pgvector-retrieved chunks the real prompt would use, so the rest of the pipeline
// (retrieval, tool-call side effects, SSE streaming) is exercised without spending API credit.
export function buildMockCompletion(userText: string, retrievedChunks: RetrievedChunk[]): MockCompletionResult {
  const lowerText = userText.toLowerCase();
  const wantsEscalation = ESCALATION_KEYWORDS.some((keyword) => lowerText.includes(keyword));

  if (wantsEscalation) {
    return {
      text: "Entendido, te conecto con un asesor humano para que te ayude con esto.",
      toolCalls: [{ name: "escalate_to_human", input: { reason: userText } }],
    };
  }

  const topProductChunk = retrievedChunks.find(
    (chunk) => chunk.documentType === "PRODUCT" && chunk.distance < RELEVANCE_THRESHOLD,
  );
  if (topProductChunk) {
    const metadata = chunkMetadata(topProductChunk);
    if (metadata?.sku) {
      const priceText = metadata.priceCOP != null ? ` (${metadata.priceCOP.toLocaleString("es-CO")} COP)` : "";
      return {
        text: `Con base en tu consulta, te recomiendo **${metadata.name ?? metadata.sku}**${priceText}. ${topProductChunk.content.slice(0, 240)}`,
        toolCalls: [
          {
            name: "recommend_product",
            input: { sku: metadata.sku, reason: `Coincide con la consulta: "${userText}"` },
          },
        ],
      };
    }
  }

  const topChunk = retrievedChunks[0];
  const grounding =
    topChunk && topChunk.distance < RELEVANCE_THRESHOLD
      ? topChunk.content.slice(0, 300)
      : "No tengo información específica sobre eso en nuestro catálogo o políticas. ¿Quieres que te conecte con un asesor humano?";

  return {
    text: grounding,
    toolCalls: [],
  };
}

export async function streamMockCompletion(
  userText: string,
  retrievedChunks: RetrievedChunk[],
  onDelta: (text: string) => void,
): Promise<MockCompletionResult> {
  const result = buildMockCompletion(userText, retrievedChunks);
  const words = result.text.split(" ");
  for (const word of words) {
    onDelta(`${word} `);
    await new Promise((resolve) => setTimeout(resolve, 15));
  }
  return result;
}
