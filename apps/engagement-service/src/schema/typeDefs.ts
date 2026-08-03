import { gql } from "graphql-tag";

export const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key", "@shareable"])

  enum ConversationStatus {
    ACTIVE
    ESCALATED
    RESOLVED
    CLOSED
  }

  enum MessageRole {
    USER
    ASSISTANT
    SYSTEM
  }

  enum EscalationStatus {
    OPEN
    ACKNOWLEDGED
    RESOLVED
  }

  type Message {
    id: ID!
    role: MessageRole!
    content: String!
    citedChunkIds: [String!]!
    createdAt: String!
  }

  type Conversation {
    id: ID!
    customerName: String
    customerEmail: String
    channel: String!
    status: ConversationStatus!
    createdAt: String!
    updatedAt: String!
    messages: [Message!]!
  }

  type EscalationTicket {
    id: ID!
    conversationId: ID!
    conversation: Conversation!
    reason: String!
    status: EscalationStatus!
    createdAt: String!
    resolvedAt: String
    assignedAgent: String
  }

  type Query {
    conversations: [Conversation!]!
    conversation(id: ID!): Conversation
    escalationTickets(status: EscalationStatus): [EscalationTicket!]!
    escalationTicket(id: ID!): EscalationTicket
  }

  type Mutation {
    startConversation(customerName: String, customerEmail: String, channel: String): Conversation!
    resolveEscalationTicket(id: ID!): EscalationTicket!
  }
`;
