---
name: catalog-with-image-gallery
description: Populates imageUrl for the 19 seeded FGM catalog SKUs using responsible, licensing-safe placeholder images and re-runs the catalog-service seed — use after product-image-gallery's rendering mechanism is already in place.
---

## Dependencia

Esta skill asume que la skill `product-image-gallery` (en este mismo repo,
`.claude/skills/product-image-gallery/SKILL.md`) ya fue aplicada — es decir,
que `ProductCard.tsx` y la página de detalle de producto en
`centinela-frontend` ya usan `next/image` para renderizar
`product.imageUrl` de forma responsive en un cuadro de 300x300. Si eso no
está hecho todavía, aplicá esa skill primero: poblar `imageUrl` sin que
nada lo renderice no tiene efecto visible.

Esta skill cubre el lado de **datos**: cómo asignarle una imagen real (o un
placeholder responsable) a cada uno de los 19 SKUs ya sembrados en
`apps/catalog-service/seed/seed.ts`.

## Límite importante de propiedad intelectual — leé esto antes de hacer nada

Centinela Dental es distribuidor autorizado de FGM Dental Group, **no es
FGM**. En este mismo proyecto ya se tomó la decisión deliberada de escribir
las descripciones de producto en `seed.ts` de forma ORIGINAL en vez de
copiar el texto del sitio de FGM (`https://fgmdentalgroup.com`), precisamente
por temas de derechos de autor. El mismo criterio aplica a las fotografías:
**no está permitido escribir código que haga scraping/fetch del sitio de
fgmdentalgroup.com para descargar y rehospedar sus fotos de producto sin
que un humano confirme que Centinela tiene licencia de uso.** No generes ni
ejecutes ningún script con ese propósito, aunque el objetivo declarado sea
"solo para desarrollo local".

Hay dos caminos válidos, documentados abajo: (A) placeholders generados
localmente para dev/demo, o (B) fotografía real con licencia confirmada,
como paso manual.

## Opción A (recomendada) — Placeholders cuadrados 300x300 para dev/demo

Objetivo: cada SKU tiene una imagen distinguible (no genérica) sin depender
de contenido de terceros con copyright.

### A.1 — Generar placeholders con `sharp`

`sharp` ya está disponible en el monorepo como dependencia transitiva:
aparece en `apps/catalog-service/pnpm-lock.yaml`/`pnpm-lock.yaml` raíz del
backend (vía `@xenova/transformers` en
`apps/engagement-service/package.json`) y también en
`centinela-frontend/pnpm-lock.yaml` (Next.js lo usa para optimización de
imágenes). Además `pnpm-workspace.yaml` del backend tiene
`allowBuilds: { sharp: true, ... }`, así que sus binarios nativos ya están
autorizados a compilar en este workspace.

Como es una dependencia transitiva (no directa), para usarla en un script
puntual del seed hay que instalarla como dependencia explícita del paquete
que la va a usar, por ejemplo en un script temporal dentro de
`apps/catalog-service`:

```bash
cd /Users/ragudc/Desktop/Roberto/rutan/centinela-backend
pnpm --filter catalog-service add -D sharp
```

Script de ejemplo para generar un placeholder cuadrado de 300x300 por
categoría (un color de fondo distinto por categoría es más útil que un
placeholder 100% genérico — ayuda a distinguir visualmente las 9 líneas de
producto en la grilla):

```ts
// apps/catalog-service/seed/generate-placeholders.ts (script de un solo uso)
import sharp from "sharp";
import { mkdirSync } from "node:fs";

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

const OUT_DIR = "../../../centinela-frontend/public/products";
mkdirSync(new URL(OUT_DIR, import.meta.url), { recursive: true });

async function makeSquare(slug: string, color: string, label: string) {
  const svg = `
    <svg width="300" height="300" xmlns="http://www.w3.org/2000/svg">
      <rect width="300" height="300" fill="${color}"/>
      <text x="150" y="160" font-size="22" text-anchor="middle"
            font-family="sans-serif" fill="white">${label}</text>
    </svg>`;
  await sharp(Buffer.from(svg))
    .resize(300, 300)
    .jpeg({ quality: 85 })
    .toFile(new URL(`${OUT_DIR}/${slug}.jpg`, import.meta.url));
}

for (const [slug, color] of Object.entries(CATEGORY_COLORS)) {
  await makeSquare(slug, color, slug.replace("-", " "));
}
```

Nota: este script escribe archivos por CATEGORÍA
(`centinela-frontend/public/products/<categorySlug>.jpg`) para minimizar
trabajo — 9 imágenes cubren los 19 SKUs. Si se prefiere una imagen distinta
por SKU (más realista, "por lo menos una imagen" por producto queda igual
de cumplido con la de categoría, pero si querés variedad real usá el sku
como nombre de archivo y generá 19).

Correlo una sola vez con `tsx`:

```bash
cd /Users/ragudc/Desktop/Roberto/rutan/centinela-backend/apps/catalog-service
npx tsx seed/generate-placeholders.ts
```

Después de correrlo, podés borrar el script o dejarlo en el repo como
utilidad reproducible — no lo agregues a ningún flujo automático de CI/seed
por defecto, es un helper manual.

### A.2 — Alternativa aún más simple: `lucide-react` a SVG/PNG

Si no querés meter `sharp` en el flujo, `lucide-react` ya es dependencia
del frontend (`centinela-frontend/package.json`,
`"lucide-react": "^1.28.0"`) y se usa en varias páginas (ej.
`ArrowLeft` en `centinela-frontend/src/app/catalog/product/[sku]/page.tsx`).
Un ícono representativo por categoría (`Sparkles` para blanqueamiento,
`Syringe` para implantes, `Lamp` para lámparas de fotocurado, etc.)
renderizado sobre un `<div>` cuadrado con fondo de color y Tailwind (sin
necesidad de rasterizarlo a archivo) es la opción de MENOR esfuerzo: en vez
de generar un archivo de imagen, el "placeholder" es simplemente un
componente `<CategoryPlaceholder categorySlug={...} />` que se muestra
cuando `product.imageUrl` es `null`. Esto vive del lado del frontend, no
requiere tocar el seed en absoluto — es la opción a elegir si no querés
tocar la base de datos todavía.

### A.3 — Alternativa sin generar nada: servicio de placeholder neutro

Para desarrollo rápido sin instalar nada, usar directo una URL de servicio
de placeholder neutro (ej. `https://placehold.co/300x300`) como valor de
`imageUrl` en el seed. Requiere agregar el dominio a
`images.remotePatterns` en `centinela-frontend/next.config.ts` (ver skill
`product-image-gallery`, sección 1). Es la opción más rápida pero la menos
"de marca" — sirve solo para probar el mecanismo de renderizado.

## Opción B — Fotografía real con licencia (producción, paso MANUAL)

Si Centinela Dental, como distribuidor autorizado, obtiene fotografías de
producto con licencia legítima de FGM Dental Group (ej. vía acuerdo de
distribución, kit de marketing oficial, o fotografía propia del producto
físico), el flujo es:

1. Un humano descarga/recibe la fotografía original (resolución arbitraria,
   no necesariamente cuadrada) y confirma que Centinela tiene derecho de
   uso — esta confirmación NO la hace Claude ni ningún script.
2. Recortarla/redimensionarla a cuadrado 300x300. Con `sharp` (ya
   disponible, ver arriba):
   ```ts
   import sharp from "sharp";
   await sharp("ruta/a/foto-original.jpg")
     .resize(300, 300, { fit: "cover", position: "centre" })
     .jpeg({ quality: 90 })
     .toFile("centinela-frontend/public/products/WHP-BLUE-35.jpg");
   ```
   `fit: "cover"` recorta al centro para llenar el cuadrado sin deformar;
   ajustá `position` si el producto no queda centrado.
3. Guardarla en `centinela-frontend/public/products/<sku>.jpg` (nombrada
   por SKU, no por categoría, para producción real cada producto debería
   tener su propia foto).
4. Setear `imageUrl: "/products/<sku>.jpg"` en el objeto correspondiente
   del array `products` en `apps/catalog-service/seed/seed.ts` (ver
   siguiente sección).

## Poblar `imageUrl` en el seed

Archivo: `apps/catalog-service/seed/seed.ts`. El tipo `SeedProduct` ya
declara `imageUrl?: string` (campo opcional, ya soportado sin cambios de
tipo) y la función `main()` ya pasa `imageUrl: product.imageUrl` tanto en
`update` como en `create` del `prisma.product.upsert(...)`. **No hace falta
tocar la lógica del seed**, solo agregar el campo a cada uno de los 19
objetos del array `products` (uno por SKU: `WHP-BLUE-35`, `WPERFECT-10`,
`WSIMPLE-6`, `DESENS-KF-2`, `VITTRA-APS-KIT`, `ELORA-APS-5`,
`AMBAR-UNI-APS`, `AMBAR-APS-BLEACH`, `QUAZAR-5G`, `AIKKON-CM-KIT`,
`ARCSYS-ABUT-KIT`, `VEZZA-FIX-KIT`, `AIKKON-GS-KIT`, `NANOSYNT-05`,
`NANOSYNT-10`, `PROT-SCREW-UNI`, `IOS-SCANNER`, `PRINT3D-DESK`,
`WITSMILE-SONIC`).

Ejemplo de edición (usando el enfoque de placeholder por categoría de la
Opción A.1):

```ts
{
  sku: "WHP-BLUE-35",
  name: "Whiteness HP Blue 35% Kit",
  categorySlug: "blanqueamiento",
  brandLine: "FGM Esthetics",
  description: "...", // sin cambios
  indications: [...], // sin cambios
  priceCOP: 385000,
  imageUrl: "/products/blanqueamiento.jpg", // <-- agregar esta línea
  specs: { concentracion: "35% peróxido de hidrógeno", presentacion: "4 jeringas de 3g" },
},
```

Repetir para cada uno de los 19 objetos, usando `/products/<categorySlug>.jpg`
(si se usó A.1 por categoría) o `/products/<sku>.jpg` (si se usó por SKU,
Opción A.2 con archivos individuales, o la fotografía real de la Opción B).

### Re-ejecutar el seed

El seed usa `upsert` (`where: { sku: product.sku }`), así que re-ejecutarlo
es seguro y no duplica productos — solo actualiza `imageUrl` (y cualquier
otro campo) de los registros existentes:

```bash
cd /Users/ragudc/Desktop/Roberto/rutan/centinela-backend
pnpm --filter catalog-service db:seed
```

Esto corre `tsx seed/seed.ts` (script definido en
`apps/catalog-service/package.json`). Requiere que
`CATALOG_DATABASE_URL` esté seteada (variable de entorno leída en
`apps/catalog-service/prisma/schema.prisma`) y que la infraestructura esté
arriba (`pnpm infra:up` en la raíz del backend si usa docker compose local).

## Verificación

1. Confirmar en base de datos (o vía GraphQL) que `imageUrl` no es `null`
   para los 19 SKUs: query `products { sku imageUrl }` contra el gateway.
2. Confirmar que los archivos estáticos existen en
   `centinela-frontend/public/products/` y son accesibles en
   `http://localhost:3000/products/<archivo>.jpg` con el frontend corriendo.
3. Visualmente: abrir `/catalog` y `/catalog/product/<sku>` en el frontend
   y confirmar que la imagen se ve cuadrada, sin deformar, y se adapta al
   achicar la ventana (mobile/tablet/desktop) — esto depende de que la skill
   `product-image-gallery` ya esté aplicada.

## Gotchas

- No confundas `categorySlug` (usado para agrupar/filtrar) con `sku` (único
  por producto) al nombrar los archivos — si usás placeholders por
  categoría, varios SKUs de la misma categoría comparten el mismo archivo
  de imagen, lo cual es intencional en la Opción A.1 pero no en producción
  real (Opción B).
- Si se agrega un dominio externo de placeholders (Opción A.3), no olvides
  `images.remotePatterns` en `centinela-frontend/next.config.ts` — si no,
  `next/image` tira error en build/runtime.
- El campo `imageUrl` es `String?` (opcional) en Prisma: si dejás algún SKU
  sin agregar la línea `imageUrl` en su objeto del seed, Prisma Client
  recibe `imageUrl: undefined` en el `update`, y un valor `undefined` en
  `data` hace que Prisma **omita ese campo del UPDATE** (no lo sobreescribe
  ni lo pone en `null`) — el valor previo en la base de datos se conserva
  tal cual. O sea: no hay riesgo de "borrar sin querer" una imagen ya
  seteada al re-correr el seed sobre un SKU al que no le agregaste
  `imageUrl` explícito. Sí revisa que estés editando el objeto correcto del
  array — los 19 SKUs están todos en el mismo archivo
  `apps/catalog-service/seed/seed.ts`, es fácil equivocarse de bloque.
