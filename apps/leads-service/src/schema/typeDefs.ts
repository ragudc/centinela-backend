import { gql } from "graphql-tag";

export const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key", "@shareable"])

  enum LeadSource {
    WEB
    WHATSAPP
    SOCIAL
    MARKETPLACE
    REFERRAL
  }

  enum LeadStatus {
    NEW
    CONTACTED
    QUALIFIED
    CONVERTED
    DISQUALIFIED
  }

  type Lead {
    id: ID!
    fullName: String!
    email: String
    phone: String
    company: String
    source: LeadSource!
    status: LeadStatus!
    notes: String
    consentEmail: Boolean!
    consentEmailAt: String
    consentSms: Boolean!
    consentSmsAt: String
    consentWhatsapp: Boolean!
    consentWhatsappAt: String
    consentSource: String
    createdAt: String!
    updatedAt: String!
  }

  input CreateLeadInput {
    fullName: String!
    email: String
    phone: String
    company: String
    source: LeadSource!
    notes: String
    consentEmail: Boolean!
    consentSms: Boolean!
    consentWhatsapp: Boolean!
    consentSource: String!
    consentTextVersion: String!
  }

  input UpdateLeadConsentInput {
    leadId: ID!
    consentEmail: Boolean
    consentSms: Boolean
    consentWhatsapp: Boolean
  }

  type Query {
    leads(status: LeadStatus, source: LeadSource, search: String): [Lead!]!
    lead(id: ID!): Lead
  }

  type Mutation {
    createLead(input: CreateLeadInput!): Lead!
    updateLeadStatus(id: ID!, status: LeadStatus!): Lead!
    # Actualiza consentimiento; solo pone en true los canales incluidos explícitamente
    # y siempre re-sella consent<Canal>At con la hora del servidor.
    updateLeadConsent(input: UpdateLeadConsentInput!): Lead!
    # Revocación de consentimiento (derecho de habeas data) — siempre disponible, sin fricción.
    revokeLeadConsent(leadId: ID!, channel: String!): Lead!
  }
`;
