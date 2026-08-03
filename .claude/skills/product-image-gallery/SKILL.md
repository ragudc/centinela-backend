---
name: product-image-gallery
description: Renders product.imageUrl as a responsive 300x300 square image in the frontend catalog grid and product detail page using next/image — use when wiring up image display for Centinela Dental's catalog (mechanism only, not populating the actual image data).
---

## Qué resuelve esta skill

El modelo `Product` en `catalog-service` ya tiene un campo `imageUrl String?`
(`apps/catalog-service/prisma/schema.prisma`), ya está expuesto en el
GraphQL subgraph (`apps/catalog-service/src/schema/typeDefs.ts`, tipo
`Product.imageUrl: String`), y el frontend ya lo pide en cada query
(`centinela-frontend/src/lib/catalog.ts`, `PRODUCT_FIELDS` incluye
`imageUrl`) y ya lo tipa en `centinela-frontend/src/lib/types.ts`
(`imageUrl: string | null`).

Lo que falta: **ningún componente del frontend renderiza esa imagen
todavía**. `centinela-frontend/src/components/catalog/ProductCard.tsx` y
`centinela-frontend/src/app/catalog/product/[sku]/page.tsx` ignoran el
campo por completo. Esta skill documenta cómo renderizarlo de forma
responsive, cuadrada (300x300), en ambas vistas.

Esta skill NO cubre de dónde salen las imágenes reales — eso es la skill
`catalog-with-image-gallery`, que depende de que esta ya esté aplicada.

## 1. Formato y ubicación de la imagen

Estándar por defecto: **cuadrado, 300x300px**.

Dos formas válidas de poblar `Product.imageUrl` (ambas ya soportadas por el
schema tal cual, sin cambios de backend):

- **Ruta local servida por Next.js (recomendado para dev/demo):** archivo en
  `centinela-frontend/public/products/<sku>.jpg` (o `.png`/`.webp`), servido
  automáticamente en `/products/<sku>.jpg`. En este caso `imageUrl` en la
  base de datos se guarda como la ruta relativa: `"/products/WHP-BLUE-35.jpg"`.
- **URL externa completa:** `"https://cdn.example.com/products/whp-blue-35.jpg"`.
  Si se usa un dominio externo, hay que añadirlo a `images.remotePatterns` en
  `centinela-frontend/next.config.ts` (hoy el archivo no tiene ninguna
  configuración de imágenes — `next/image` bloquea por defecto cualquier
  dominio remoto no declarado). Ejemplo:

  ```ts
  // centinela-frontend/next.config.ts
  import type { NextConfig } from "next";

  const nextConfig: NextConfig = {
    images: {
      remotePatterns: [{ protocol: "https", hostname: "cdn.example.com" }],
    },
  };

  export default nextConfig;
  ```

  Para rutas locales bajo `public/` no se requiere ninguna configuración
  adicional.

No hace falta ningún cambio en `apps/catalog-service` para esto: el schema,
resolver y typeDefs ya pasan `imageUrl` tal cual sin transformarlo
(`apps/catalog-service/src/resolvers/index.ts` no tiene un resolver custom
para `imageUrl`, así que Prisma lo entrega directo).

## 2. Renderizado en ProductCard.tsx (grilla)

Archivo: `centinela-frontend/src/components/catalog/ProductCard.tsx`.

Usa **`next/image`**, nunca `<img>` plano — `next/image` da responsive +
lazy loading + optimización automática gratis. El componente `Card` de
shadcn (`centinela-frontend/src/components/ui/card.tsx`) ya tiene estilos
preparados para una imagen como primer hijo:
`has-[>img:first-child]:pt-0` y `*:[img:first-child]:rounded-t-xl` —
es decir, si la imagen es el primer elemento dentro de `<Card>`, el propio
sistema de diseño le quita el padding superior y le redondea las esquinas
automáticamente. Aprovecha eso poniendo la imagen ANTES de `CardHeader`.

```tsx
// centinela-frontend/src/components/catalog/ProductCard.tsx
import Image from "next/image";
// ...imports existentes...

export function ProductCard({ product }: { product: Product }) {
  return (
    <Link href={`/catalog/product/${product.sku}`}>
      <Card className="h-full transition-colors hover:border-primary">
        <div className="relative aspect-square w-full overflow-hidden bg-muted">
          <Image
            src={product.imageUrl ?? "/products/placeholder.jpg"}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover"
          />
        </div>
        <CardHeader className="space-y-2">
          {/* ...contenido existente sin cambios... */}
        </CardHeader>
        <CardContent className="space-y-2">
          {/* ...contenido existente sin cambios... */}
        </CardContent>
      </Card>
    </Link>
  );
}
```

Puntos clave de las clases:

- `aspect-square w-full` — fuerza el contenedor a ser cuadrado en
  cualquier ancho (mobile, tablet, desktop), sin importar el aspect ratio
  real del archivo de imagen.
- `fill` en `<Image>` requiere que el contenedor padre tenga `position:
  relative` (o `absolute`/`fixed`) y una altura definida — de ahí el
  `relative` en el `div` contenedor; `aspect-square` le da la altura.
  `object-cover` en `<Image>` recorta la imagen para llenar el cuadrado sin
  deformarla.
- `sizes` le dice al navegador qué ancho real va a ocupar la imagen en cada
  breakpoint, para que `next/image` sirva la resolución correcta — esto
  importa porque la grilla en `ProductGrid.tsx`
  (`centinela-frontend/src/components/catalog/ProductGrid.tsx`) es
  `grid gap-4 sm:grid-cols-2 lg:grid-cols-3`, o sea 1 columna en mobile, 2 en
  tablet (`sm:`), 3 en desktop (`lg:`).
- `bg-muted` en el contenedor da un fondo neutro mientras la imagen carga o
  si el archivo de placeholder es más pequeño que 300x300.
- Fallback `?? "/products/placeholder.jpg"` — como `imageUrl` es opcional
  (`String?` en Prisma, `string | null` en TS), siempre hay que manejar el
  caso null. Ver skill `catalog-with-image-gallery` para cómo generar ese
  placeholder genérico.

Alternativa sin `fill` (más simple si no querés depender de un contenedor
`relative`): usar `width`/`height` fijos + clases de Tailwind para hacerlo
responsive:

```tsx
<Image
  src={product.imageUrl ?? "/products/placeholder.jpg"}
  alt={product.name}
  width={300}
  height={300}
  className="aspect-square w-full h-auto object-cover rounded-t-xl"
/>
```

Ambos enfoques cumplen "100% responsive, todos los tamaños de pantalla".
Preferí `fill` si el contenedor ya está bien definido por la grilla (caso de
`ProductCard`); preferí `width`/`height` fijos si la imagen vive suelta
fuera de un contenedor con altura controlada (caso de la página de detalle,
ver abajo).

## 3. Renderizado en la página de detalle

Archivo: `centinela-frontend/src/app/catalog/product/[sku]/page.tsx`.

Hoy esta página es un `<div className="mx-auto max-w-3xl px-6 py-12
space-y-6">` con secciones apiladas verticalmente (título, precio,
descripción, indicaciones) y ninguna imagen. Insertá la imagen arriba,
centrada y con el mismo tope de 300x300 — no la hagas gigante ni la estires
a todo el ancho del contenedor de 3xl:

```tsx
import Image from "next/image";
// ...imports existentes...

// dentro del componente, antes de la sección "Descripción":
<div className="relative mx-auto aspect-square w-full max-w-[300px] overflow-hidden rounded-lg bg-muted">
  <Image
    src={product.imageUrl ?? "/products/placeholder.jpg"}
    alt={product.name}
    fill
    sizes="300px"
    className="object-cover"
  />
</div>
```

`max-w-[300px]` respeta el tamaño estándar de 300x300 tal como lo pidió el
usuario, mientras `w-full` + `aspect-square` lo hacen encoger de forma
responsive en pantallas angostas (nunca desborda en mobile).

## 4. Extensión futura: múltiples imágenes por producto (NO implementar ahora)

El requisito actual dice "al menos una imagen o más" — con el campo único
`imageUrl` ya se cumple ("una imagen" es suficiente). Si en el futuro se
necesita una galería con varias fotos por producto, las dos rutas de
extensión son:

- **Simple:** cambiar `imageUrl String?` por `images String[]` en
  `apps/catalog-service/prisma/schema.prisma` (array de rutas/URLs), exponer
  `images: [String!]!` en el typeDef, y en el frontend renderizar un
  carrusel o grilla de thumbnails usando el mismo patrón `aspect-square` +
  `next/image` por cada elemento del array.
- **Relacional:** crear un modelo `ProductImage` (`id`, `productId`, `url`,
  `sortOrder`, `alt`) con relación 1-a-N a `Product`, para poder tener
  metadata por imagen (orden de despliegue, texto alternativo específico,
  etc.) sin sobrecargar el modelo `Product`.

Cualquiera de las dos requiere migración de Prisma (`db:migrate`) y no debe
hacerse como parte de esta skill — queda documentado solo como referencia.

## Gotchas

- No uses `<img>` crudo: pierdes lazy-loading, `srcset` automático y el
  proyecto ya tiene `next/image` disponible sin dependencias nuevas (Next
  16.2.12 ya está en `centinela-frontend/package.json`).
- Si usás `fill`, el contenedor padre DEBE tener `position: relative` (o
  equivalente) y una altura no-cero, si no la imagen colapsa a 0px.
- Recordá el `alt={product.name}` siempre — sin eso, ESLint de
  `eslint-config-next` (ya configurado en el proyecto) marca error de
  accesibilidad.
- El array `sizes` debe reflejar los breakpoints reales de
  `ProductGrid.tsx` (`sm:grid-cols-2 lg:grid-cols-3`); si cambia la grilla,
  actualizá `sizes` para que siga siendo preciso.
