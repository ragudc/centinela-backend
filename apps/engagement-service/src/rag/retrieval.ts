import { prisma } from "../prisma.js";
import { toVectorLiteral } from "./embeddings.js";

export interface RetrievedChunk {
  id: string;
  content: string;
  documentTitle: string;
  documentType: "POLICY" | "PRODUCT";
  metadata: unknown;
  distance: number;
}

export async function retrieveRelevantChunks(
  queryEmbedding: number[],
  limit = 5,
): Promise<RetrievedChunk[]> {
  const vectorLiteral = toVectorLiteral(queryEmbedding);
  return prisma.$queryRaw<RetrievedChunk[]>`
    SELECT
      kc.id,
      kc.content,
      kc.metadata,
      kd.title AS "documentTitle",
      kd.type AS "documentType",
      kc.embedding <=> ${vectorLiteral}::vector AS distance
    FROM knowledge_chunks kc
    JOIN knowledge_documents kd ON kd.id = kc."documentId"
    ORDER BY kc.embedding <=> ${vectorLiteral}::vector
    LIMIT ${limit}
  `;
}
