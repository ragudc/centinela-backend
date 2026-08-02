import type { Category, Product } from "../../prisma/generated/client/index.js";
import { prisma } from "../prisma.js";

export const resolvers = {
  Query: {
    categories: () => prisma.category.findMany({ orderBy: { name: "asc" } }),
    category: (_: unknown, args: { slug: string }) =>
      prisma.category.findUnique({ where: { slug: args.slug } }),
    products: (_: unknown, args: { categorySlug?: string; search?: string }) =>
      prisma.product.findMany({
        where: {
          category: args.categorySlug ? { slug: args.categorySlug } : undefined,
          OR: args.search
            ? [
                { name: { contains: args.search, mode: "insensitive" } },
                { description: { contains: args.search, mode: "insensitive" } },
              ]
            : undefined,
        },
        orderBy: { name: "asc" },
      }),
    product: (_: unknown, args: { sku: string }) =>
      prisma.product.findUnique({ where: { sku: args.sku } }),
  },
  Category: {
    parent: (category: Category) =>
      category.parentId ? prisma.category.findUnique({ where: { id: category.parentId } }) : null,
    children: (category: Category) => prisma.category.findMany({ where: { parentId: category.id } }),
    products: (category: Category) => prisma.product.findMany({ where: { categoryId: category.id } }),
  },
  Product: {
    category: (product: Product) => prisma.category.findUnique({ where: { id: product.categoryId } }),
    price: (product: Product) => ({ amount: product.priceCOP, currency: product.currency }),
    specsJson: (product: Product) => (product.specs ? JSON.stringify(product.specs) : null),
  },
};
