import { gql } from "graphql-tag";

export const typeDefs = gql`
  extend schema
    @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key", "@shareable"])

  enum StockStatus {
    IN_STOCK
    LOW_STOCK
    OUT_OF_STOCK
  }

  type Money @shareable {
    amount: Int!
    currency: String!
  }

  type Category {
    id: ID!
    slug: String!
    name: String!
    description: String!
    parent: Category
    children: [Category!]!
    products: [Product!]!
  }

  type Product {
    id: ID!
    sku: String!
    name: String!
    category: Category!
    brandLine: String!
    description: String!
    indications: [String!]!
    price: Money!
    professionalOnly: Boolean!
    stockStatus: StockStatus!
    imageUrl: String
    specsJson: String
  }

  type Query {
    categories: [Category!]!
    category(slug: String!): Category
    products(categorySlug: String, search: String): [Product!]!
    product(sku: String!): Product
  }
`;
