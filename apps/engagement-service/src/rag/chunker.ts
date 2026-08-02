export interface ProductForChunking {
  sku: string;
  name: string;
  brandLine: string;
  categoryName: string;
  description: string;
  indications: string[];
  priceCOP: number;
}

/** Products are short and atomic — one chunk per product beats splitting them. */
export function chunkProduct(product: ProductForChunking): string {
  const price = product.priceCOP.toLocaleString("es-CO");
  return [
    `Producto: ${product.name} (SKU: ${product.sku})`,
    `Línea: ${product.brandLine} — Categoría: ${product.categoryName}`,
    `Precio: $${price} COP`,
    `Indicaciones: ${product.indications.join(", ")}`,
    `Descripción: ${product.description}`,
  ].join("\n");
}

export interface PolicyChunk {
  index: number;
  content: string;
}

/** Splits a policy markdown doc on H2 boundaries. Our authored policy docs are short
 * enough that a section-per-chunk split is sufficient — no token-based sub-splitting. */
export function chunkPolicyMarkdown(title: string, markdown: string): PolicyChunk[] {
  const sections = markdown
    .split(/\n(?=## )/g)
    .map((section) => section.trim())
    .filter((section) => section.length > 0);

  return sections.map((section, index) => ({
    index,
    content: `${title}\n\n${section}`,
  }));
}
