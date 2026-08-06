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

// Cosine distance threshold above which a chunk is considered irrelevant.
// all-MiniLM-L6-v2 produces L2-normalised vectors; distance ranges 0–2.
// Chunks with distance > 0.6 are too dissimilar to ground a factual answer.
const MAX_DISTANCE = 0.6;

async function retrieveByType(
  queryEmbedding: number[],
  documentType: "PRODUCT" | "POLICY",
  limit: number,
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
    WHERE kd.type = ${documentType}::"KnowledgeDocumentType"
      AND kc.embedding <=> ${vectorLiteral}::vector < ${MAX_DISTANCE}
    ORDER BY kc.embedding <=> ${vectorLiteral}::vector
    LIMIT ${limit}
  `;
}

// Plain top-K KNN across all chunk types lets policy content (5-6 chunks per document, vs.
// one chunk per product) crowd out every product candidate for many queries — a 23-chunk
// corpus on a lightweight local embedding model doesn't separate "policy" from "product"
// cleanly enough for that to self-correct. Retrieving each type's own top-K and merging
// guarantees a product candidate is always in context when a relevant one exists, instead of
// only when it happens to out-score every policy chunk on raw cosine distance.
export async function retrieveRelevantChunks(
  queryEmbedding: number[],
  limit = 5,
): Promise<RetrievedChunk[]> {
  const perType = Math.max(2, Math.ceil(limit / 2));
  const [productChunks, policyChunks] = await Promise.all([
    retrieveByType(queryEmbedding, "PRODUCT", perType),
    retrieveByType(queryEmbedding, "POLICY", perType),
  ]);
  return [...productChunks, ...policyChunks].sort((a, b) => a.distance - b.distance);
}
