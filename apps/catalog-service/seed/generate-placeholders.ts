// Genera imágenes cuadradas 300x300 usadas como imagen de producto para
// desarrollo/demo local: una por SKU, con color de línea + ícono representativo
// de lucide-static. NO descarga ni rehospeda contenido de terceros — ver la
// skill catalog-with-image-gallery para el criterio de derechos de imagen.
// Utilidad de un solo uso, no forma parte de ningún flujo automático de seed/CI.
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CATEGORY_COLORS: Record<string, string> = {
  blanqueamiento: "#38bdf8",
  "resinas-compuestas": "#f472b6",
  "lamparas-fotocurado": "#facc15",
  implantes: "#a78bfa",
  "cirugia-guiada": "#fb923c",
  biomateriales: "#4ade80",
  protesis: "#60a5fa",
  "cad-cam": "#f87171",
  "higiene-oral": "#34d399",
};

interface ProductImageSpec {
  sku: string;
  categorySlug: keyof typeof CATEGORY_COLORS;
  icon: string; // lucide-static icon file name (kebab-case, no extension)
}

const PRODUCTS: ProductImageSpec[] = [
  { sku: "WHP-BLUE-35", categorySlug: "blanqueamiento", icon: "sparkles" },
  { sku: "WPERFECT-10", categorySlug: "blanqueamiento", icon: "sparkles" },
  { sku: "WSIMPLE-6", categorySlug: "blanqueamiento", icon: "sparkles" },
  { sku: "DESENS-KF-2", categorySlug: "blanqueamiento", icon: "droplet" },
  { sku: "VITTRA-APS-KIT", categorySlug: "resinas-compuestas", icon: "syringe" },
  { sku: "ELORA-APS-5", categorySlug: "resinas-compuestas", icon: "syringe" },
  { sku: "AMBAR-UNI-APS", categorySlug: "resinas-compuestas", icon: "syringe" },
  { sku: "AMBAR-APS-BLEACH", categorySlug: "resinas-compuestas", icon: "syringe" },
  { sku: "QUAZAR-5G", categorySlug: "lamparas-fotocurado", icon: "zap" },
  { sku: "AIKKON-CM-KIT", categorySlug: "implantes", icon: "bolt" },
  { sku: "ARCSYS-ABUT-KIT", categorySlug: "implantes", icon: "bolt" },
  { sku: "VEZZA-FIX-KIT", categorySlug: "implantes", icon: "bolt" },
  { sku: "AIKKON-GS-KIT", categorySlug: "cirugia-guiada", icon: "crosshair" },
  { sku: "NANOSYNT-05", categorySlug: "biomateriales", icon: "bone" },
  { sku: "NANOSYNT-10", categorySlug: "biomateriales", icon: "bone" },
  { sku: "PROT-SCREW-UNI", categorySlug: "protesis", icon: "cog" },
  { sku: "IOS-SCANNER", categorySlug: "cad-cam", icon: "scan" },
  { sku: "PRINT3D-DESK", categorySlug: "cad-cam", icon: "printer" },
  { sku: "WITSMILE-SONIC", categorySlug: "higiene-oral", icon: "smile" },
];

// seed/ -> catalog-service/ -> apps/ -> centinela-backend/ -> rutan/, then into
// the sibling centinela-frontend repo (4 levels up, not 3).
const OUT_DIR = "../../../../centinela-frontend/public/products";
mkdirSync(new URL(OUT_DIR, import.meta.url), { recursive: true });

const ICONS_DIR = fileURLToPath(new URL("../node_modules/lucide-static/icons/", import.meta.url));

function loadIconBody(iconName: string): string {
  const raw = readFileSync(`${ICONS_DIR}${iconName}.svg`, "utf-8");
  const inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  return inner.replace(/currentColor/g, "white");
}

async function makeProductImage(sku: string, color: string, iconName: string) {
  const iconBody = loadIconBody(iconName);
  // Icons are 24x24 viewBox; scale 5x (120x120) and center in the 300x300 canvas.
  const svg = `
    <svg width="300" height="300" xmlns="http://www.w3.org/2000/svg">
      <rect width="300" height="300" fill="${color}"/>
      <g transform="translate(90, 90) scale(5)"
         fill="none" stroke="white" stroke-width="2"
         stroke-linecap="round" stroke-linejoin="round">${iconBody}</g>
    </svg>`;
  await sharp(Buffer.from(svg))
    .resize(300, 300)
    .jpeg({ quality: 85 })
    .toFile(fileURLToPath(new URL(`${OUT_DIR}/${sku}.jpg`, import.meta.url)));
}

for (const product of PRODUCTS) {
  await makeProductImage(product.sku, CATEGORY_COLORS[product.categorySlug], product.icon);
}

// Placeholder genérico usado como fallback cuando product.imageUrl es null.
await makeProductImage("placeholder", "#94a3b8", "shield-check");

console.log(`Generadas ${PRODUCTS.length + 1} imágenes por SKU en ${OUT_DIR}`);
