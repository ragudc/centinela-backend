// Domain types shared between backend services. Each service's GraphQL schema is
// self-contained (no cross-subgraph entities, see docs/architecture/next-phase.md) —
// this package only holds the handful of primitives that show up in more than one
// service's payloads, not a generated client.

export type CurrencyCode = "COP" | "USD";

export interface Money {
  amount: number;
  currency: CurrencyCode;
}

export type ConversationStatus = "ACTIVE" | "ESCALATED" | "RESOLVED" | "CLOSED";
export type EscalationStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";

/** Denormalized product fields carried in engagement-service's recommend_product tool
 * payload and KnowledgeChunk.metadata, avoiding a live join back to catalog-service. */
export interface ProductRecommendation {
  sku: string;
  name: string;
  price: Money;
  reason: string;
}
