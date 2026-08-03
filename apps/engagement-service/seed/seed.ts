import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "../prisma/generated/client/index.js";
import { embedText, toVectorLiteral } from "../src/rag/embeddings.js";
import { chunkPolicyMarkdown, chunkProduct } from "../src/rag/chunker.js";

const prisma = new PrismaClient();
const __dirname = dirname(fileURLToPath(import.meta.url));
const CATALOG_SERVICE_URL = process.env.CATALOG_SERVICE_URL ?? "http://localhost:4001/graphql";

interface CatalogProduct {
  sku: string;
  name: string;
  brandLine: string;
  description: string;
  indications: string[];
  price: { amount: number; currency: string };
  category: { name: string; slug: string };
}

async function fetchCatalogProducts(): Promise<CatalogProduct[]> {
  const query = `
    query {
      products {
        sku name brandLine description indications
        price { amount currency }
        category { name slug }
      }
    }
  `;
  const response = await fetch(CATALOG_SERVICE_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!response.ok) {
    throw new Error(
      `Failed to fetch products from catalog-service (${response.status}). Is it running and seeded?`,
    );
  }
  const json = (await response.json()) as { data?: { products: CatalogProduct[] }; errors?: unknown };
  if (!json.data) throw new Error(`catalog-service returned errors: ${JSON.stringify(json.errors)}`);
  return json.data.products;
}

async function seedProductChunks(products: CatalogProduct[]) {
  console.log(`Embedding ${products.length} products into the knowledge base...`);
  for (const product of products) {
    const content = chunkProduct({
      sku: product.sku,
      name: product.name,
      brandLine: product.brandLine,
      categoryName: product.category.name,
      description: product.description,
      indications: product.indications,
      priceCOP: product.price.amount,
    });

    const document = await prisma.knowledgeDocument.upsert({
      where: { type_sourceRef: { type: "PRODUCT", sourceRef: product.sku } },
      update: { title: product.name, content },
      create: { type: "PRODUCT", sourceRef: product.sku, title: product.name, content },
    });

    await prisma.knowledgeChunk.deleteMany({ where: { documentId: document.id } });
    const embedding = await embedText(content);
    const metadata = {
      sku: product.sku,
      name: product.name,
      priceCOP: product.price.amount,
      categorySlug: product.category.slug,
    };
    const chunkId = crypto.randomUUID();
    await prisma.$executeRaw`
      INSERT INTO knowledge_chunks (id, "documentId", "chunkIndex", content, embedding, metadata)
      VALUES (${chunkId}, ${document.id}, 0, ${content}, ${toVectorLiteral(embedding)}::vector, ${JSON.stringify(metadata)}::jsonb)
    `;
  }
}

async function seedPolicyChunks() {
  const policiesDir = join(__dirname, "policies");
  const files = readdirSync(policiesDir).filter((file) => file.endsWith(".md"));
  console.log(`Embedding ${files.length} policy documents into the knowledge base...`);

  for (const file of files) {
    const markdown = readFileSync(join(policiesDir, file), "utf-8");
    const titleMatch = markdown.match(/^#\s+(.+)$/m);
    const title = titleMatch?.[1] ?? file;

    const document = await prisma.knowledgeDocument.upsert({
      where: { type_sourceRef: { type: "POLICY", sourceRef: file } },
      update: { title, content: markdown },
      create: { type: "POLICY", sourceRef: file, title, content: markdown },
    });

    await prisma.knowledgeChunk.deleteMany({ where: { documentId: document.id } });
    const chunks = chunkPolicyMarkdown(title, markdown);
    for (const chunk of chunks) {
      const embedding = await embedText(chunk.embeddingText);
      const chunkId = crypto.randomUUID();
      await prisma.$executeRaw`
        INSERT INTO knowledge_chunks (id, "documentId", "chunkIndex", content, embedding, metadata)
        VALUES (${chunkId}, ${document.id}, ${chunk.index}, ${chunk.content}, ${toVectorLiteral(embedding)}::vector, ${JSON.stringify({ title })}::jsonb)
      `;
    }
  }
}

async function main() {
  const products = await fetchCatalogProducts();
  await seedProductChunks(products);
  await seedPolicyChunks();
  console.log("Knowledge base seed complete.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
