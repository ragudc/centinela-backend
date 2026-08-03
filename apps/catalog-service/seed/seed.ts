import { PrismaClient, type StockStatus } from "../prisma/generated/client/index.js";

const prisma = new PrismaClient();

const categories = [
  {
    slug: "blanqueamiento",
    name: "Blanqueamiento",
    description:
      "Sistemas de blanqueamiento dental para consultorio y para entrega a pacientes, incluyendo manejo de sensibilidad.",
  },
  {
    slug: "resinas-compuestas",
    name: "Resinas Compuestas",
    description: "Resinas compuestas estéticas para restauraciones directas anteriores y posteriores.",
  },
  {
    slug: "lamparas-fotocurado",
    name: "Lámparas de Fotocurado",
    description: "Equipos de fotopolimerización LED para consultorio.",
  },
  {
    slug: "implantes",
    name: "Implantes",
    description: "Sistemas de implantes dentales y componentes protésicos asociados.",
  },
  {
    slug: "cirugia-guiada",
    name: "Cirugía Guiada",
    description: "Soluciones de flujo digital y kits para cirugía guiada de implantes.",
  },
  {
    slug: "biomateriales",
    name: "Biomateriales",
    description: "Injertos óseos y biomateriales para procedimientos regenerativos.",
  },
  {
    slug: "protesis",
    name: "Prótesis",
    description: "Componentes protésicos para rehabilitación sobre implantes.",
  },
  {
    slug: "cad-cam",
    name: "CAD/CAM Digital",
    description: "Escáneres intraorales e impresoras 3D para flujo de trabajo digital.",
  },
  {
    slug: "higiene-oral",
    name: "Higiene Oral",
    description: "Productos de higiene oral para recomendación y venta a pacientes.",
  },
] as const;

type SeedProduct = {
  sku: string;
  name: string;
  categorySlug: (typeof categories)[number]["slug"];
  brandLine: string;
  description: string;
  indications: string[];
  priceCOP: number;
  professionalOnly?: boolean;
  stockStatus?: StockStatus;
  imageUrl?: string;
  specs?: Record<string, string>;
};

const products: SeedProduct[] = [
  {
    sku: "WHP-BLUE-35",
    name: "Whiteness HP Blue 35% Kit",
    categorySlug: "blanqueamiento",
    imageUrl: "/products/WHP-BLUE-35.jpg",
    brandLine: "FGM Esthetics",
    description:
      "Gel de blanqueamiento de consultorio a base de peróxido de hidrógeno al 35%, con espesante que reduce la sensibilidad post-operatoria y facilita el control de aplicación.",
    indications: ["Blanqueamiento en consultorio", "Casos de tinción moderada a severa"],
    priceCOP: 385000,
    specs: { concentracion: "35% peróxido de hidrógeno", presentacion: "4 jeringas de 3g" },
  },
  {
    sku: "WPERFECT-10",
    name: "Whiteness Perfect 10% Kit",
    categorySlug: "blanqueamiento",
    imageUrl: "/products/WPERFECT-10.jpg",
    brandLine: "FGM Home Care",
    description:
      "Gel de blanqueamiento supervisado para uso en casa con peróxido de carbamida al 10%, entregado por el odontólogo para tratamiento nocturno del paciente.",
    indications: ["Blanqueamiento domiciliario supervisado", "Mantenimiento post-blanqueamiento en consultorio"],
    priceCOP: 210000,
    specs: { concentracion: "10% peróxido de carbamida", presentacion: "3 jeringas de 3g" },
  },
  {
    sku: "WSIMPLE-6",
    name: "Whiteness Simple 6% Kit",
    categorySlug: "blanqueamiento",
    imageUrl: "/products/WSIMPLE-6.jpg",
    brandLine: "FGM Home Care",
    description:
      "Gel de blanqueamiento domiciliario de baja concentración, indicado para pacientes con sensibilidad previa o como protocolo de mantenimiento prolongado.",
    indications: ["Pacientes con sensibilidad dental", "Mantenimiento de largo plazo"],
    priceCOP: 165000,
    specs: { concentracion: "6% peróxido de carbamida", presentacion: "3 jeringas de 3g" },
  },
  {
    sku: "DESENS-KF-2",
    name: "Desensibilize KF 2%",
    categorySlug: "blanqueamiento",
    imageUrl: "/products/DESENS-KF-2.jpg",
    brandLine: "FGM Home Care",
    description:
      "Gel desensibilizante a base de nitrato de potasio y fluoruro de sodio, indicado antes o después de sesiones de blanqueamiento para controlar la sensibilidad dental.",
    indications: ["Sensibilidad post-blanqueamiento", "Sensibilidad dentinaria general"],
    priceCOP: 95000,
    specs: { composicion: "Nitrato de potasio 3% + fluoruro de sodio 2%", presentacion: "3 jeringas de 3g" },
  },
  {
    sku: "VITTRA-APS-KIT",
    name: "Vittra APS Unique Starter Kit",
    categorySlug: "resinas-compuestas",
    imageUrl: "/products/VITTRA-APS-KIT.jpg",
    brandLine: "FGM Esthetics",
    description:
      "Resina compuesta universal de tecnología APS (Advanced Polymerization System) con un solo tono de alta capacidad de mimetismo óptico, kit inicial para restauraciones directas.",
    indications: ["Restauraciones anteriores y posteriores", "Casos que requieren mimetismo óptico simplificado"],
    priceCOP: 720000,
    stockStatus: "LOW_STOCK",
    specs: { tecnologia: "APS - tono único", presentacion: "4 jeringas de 4g" },
  },
  {
    sku: "ELORA-APS-5",
    name: "Elóra APS Kit (5 tonos)",
    categorySlug: "resinas-compuestas",
    imageUrl: "/products/ELORA-APS-5.jpg",
    brandLine: "FGM Esthetics",
    description:
      "Resina compuesta nanoparticulada de alta estética con sistema de 5 tonos, formulada para restauraciones directas de alta exigencia estética en dientes anteriores.",
    indications: ["Restauraciones anteriores de alta estética", "Estratificación"],
    priceCOP: 890000,
    specs: { presentacion: "5 jeringas de 4g", tonos: "A1, A2, A3, A3.5, B1" },
  },
  {
    sku: "AMBAR-UNI-APS",
    name: "Ambar Universal APS (jeringa)",
    categorySlug: "resinas-compuestas",
    imageUrl: "/products/AMBAR-UNI-APS.jpg",
    brandLine: "FGM Esthetics",
    description:
      "Resina compuesta universal de uso general para restauraciones directas, con buena resistencia al desgaste y facilidad de pulido.",
    indications: ["Restauraciones de rutina", "Reposición de resina en clínicas de alto volumen"],
    priceCOP: 145000,
    specs: { presentacion: "Jeringa 4g" },
  },
  {
    sku: "AMBAR-APS-BLEACH",
    name: "Ambar APS Bleach",
    categorySlug: "resinas-compuestas",
    imageUrl: "/products/AMBAR-APS-BLEACH.jpg",
    brandLine: "FGM Esthetics",
    description:
      "Resina compuesta en tono bleach para restauraciones en dientes previamente blanqueados o de tono naturalmente muy claro.",
    indications: ["Restauraciones post-blanqueamiento", "Dientes de tono muy claro"],
    priceCOP: 155000,
    specs: { presentacion: "Jeringa 4g", tono: "Bleach" },
  },
  {
    sku: "QUAZAR-5G",
    name: "Quazar 5G Lámpara de Fotocurado LED",
    categorySlug: "lamparas-fotocurado",
    imageUrl: "/products/QUAZAR-5G.jpg",
    brandLine: "FGM Esthetics",
    description:
      "Lámpara de fotocurado LED inalámbrica de alta irradiancia, compatible con la mayoría de resinas y cementos fotopolimerizables del mercado.",
    indications: ["Fotopolimerización de resinas compuestas", "Cementación de restauraciones indirectas"],
    priceCOP: 1650000,
    specs: { tipo: "LED inalámbrica", irradiancia: "Alta potencia multipico" },
  },
  {
    sku: "AIKKON-CM-KIT",
    name: "Aikkon Cone Morse Kit de Fijación",
    categorySlug: "implantes",
    imageUrl: "/products/AIKKON-CM-KIT.jpg",
    brandLine: "FGM Implants",
    description:
      "Sistema de implante de conexión cono morse con superficie tratada para osteointegración, indicado para rehabilitación unitaria y múltiple.",
    indications: ["Rehabilitación implantosoportada unitaria", "Rehabilitación múltiple"],
    priceCOP: 950000,
    specs: { conexion: "Cono Morse", superficie: "Tratamiento de superficie osteoconductor" },
  },
  {
    sku: "ARCSYS-ABUT-KIT",
    name: "Arcsys Kit de Pilar Protésico",
    categorySlug: "implantes",
    imageUrl: "/products/ARCSYS-ABUT-KIT.jpg",
    brandLine: "FGM Implants",
    description:
      "Kit de componentes protésicos para el sistema Arcsys, con conexión sin hexágono que favorece estabilidad y sellado biológico.",
    indications: ["Rehabilitación protésica sobre implante Arcsys"],
    priceCOP: 680000,
    specs: { sistema: "Arcsys", conexion: "Sin hexágono externo" },
  },
  {
    sku: "VEZZA-FIX-KIT",
    name: "Vezza Kit de Fijación de Implante",
    categorySlug: "implantes",
    imageUrl: "/products/VEZZA-FIX-KIT.jpg",
    brandLine: "FGM Implants",
    description:
      "Sistema de implante cónico de instalación versátil, indicado tanto para protocolos convencionales como de carga inmediata en hueso de calidad adecuada.",
    indications: ["Protocolo convencional de dos fases", "Carga inmediata en casos seleccionados"],
    priceCOP: 890000,
    stockStatus: "OUT_OF_STOCK",
    specs: { forma: "Cónica", protocolo: "Convencional o carga inmediata" },
  },
  {
    sku: "AIKKON-GS-KIT",
    name: "Aikkon Kit de Cirugía Guiada",
    categorySlug: "cirugia-guiada",
    imageUrl: "/products/AIKKON-GS-KIT.jpg",
    brandLine: "FGM Digital",
    description:
      "Kit completo de fresas e instrumental guiado compatible con planificación digital, para instalación precisa de implantes Aikkon mediante guía quirúrgica.",
    indications: ["Cirugía guiada estática", "Casos planificados con escáner intraoral y tomografía"],
    priceCOP: 2100000,
    specs: { compatibilidad: "Sistema Aikkon", flujo: "Planificación digital + guía impresa" },
  },
  {
    sku: "NANOSYNT-05",
    name: "Nanosynt Injerto Óseo 0.5g",
    categorySlug: "biomateriales",
    imageUrl: "/products/NANOSYNT-05.jpg",
    brandLine: "FGM Implants",
    description:
      "Biomaterial sintético osteoconductor de fosfato de calcio, indicado para regeneración ósea guiada en defectos de tamaño pequeño a moderado.",
    indications: ["Preservación de alveolo", "Defectos óseos pequeños"],
    priceCOP: 320000,
    specs: { composicion: "Fosfato de calcio bifásico", presentacion: "0.5g" },
  },
  {
    sku: "NANOSYNT-10",
    name: "Nanosynt Injerto Óseo 1.0g",
    categorySlug: "biomateriales",
    imageUrl: "/products/NANOSYNT-10.jpg",
    brandLine: "FGM Implants",
    description:
      "Biomaterial sintético osteoconductor de fosfato de calcio en presentación de mayor volumen, para regeneración ósea en defectos moderados a extensos.",
    indications: ["Elevación de seno", "Defectos óseos moderados a extensos"],
    priceCOP: 540000,
    specs: { composicion: "Fosfato de calcio bifásico", presentacion: "1.0g" },
  },
  {
    sku: "PROT-SCREW-UNI",
    name: "Kit Universal de Tornillos Protésicos",
    categorySlug: "protesis",
    imageUrl: "/products/PROT-SCREW-UNI.jpg",
    brandLine: "FGM Implants",
    description:
      "Kit de tornillos protésicos de repuesto compatibles con las principales conexiones del portafolio de implantes distribuido, para uso en laboratorio y consultorio.",
    indications: ["Reposición de tornillo protésico", "Stock de laboratorio dental"],
    priceCOP: 210000,
    specs: { compatibilidad: "Múltiples sistemas de conexión" },
  },
  {
    sku: "IOS-SCANNER",
    name: "Escáner Intraoral (modelo distribuido)",
    categorySlug: "cad-cam",
    imageUrl: "/products/IOS-SCANNER.jpg",
    brandLine: "FGM Digital",
    description:
      "Escáner intraoral de alta precisión para captura de impresiones digitales, integrable con flujo de trabajo de cirugía guiada y prótesis digital.",
    indications: ["Impresión digital para prótesis", "Planificación de cirugía guiada"],
    priceCOP: 45000000,
    stockStatus: "LOW_STOCK",
    specs: { tipo: "Escáner intraoral", conectividad: "Software de flujo digital incluido" },
  },
  {
    sku: "PRINT3D-DESK",
    name: "Impresora 3D de Escritorio (modelo distribuido)",
    categorySlug: "cad-cam",
    imageUrl: "/products/PRINT3D-DESK.jpg",
    brandLine: "FGM Digital",
    description:
      "Impresora 3D de resina para uso en consultorio o laboratorio, indicada para impresión de guías quirúrgicas, modelos de estudio y férulas.",
    indications: ["Impresión de guías quirúrgicas", "Modelos de estudio", "Férulas oclusales"],
    priceCOP: 18500000,
    specs: { tecnologia: "Impresión por resina", uso: "Consultorio o laboratorio" },
  },
  {
    sku: "WITSMILE-SONIC",
    name: "Witsmile Cepillo Sónico",
    categorySlug: "higiene-oral",
    imageUrl: "/products/WITSMILE-SONIC.jpg",
    brandLine: "FGM Home Care",
    description:
      "Cepillo dental sónico recargable para recomendación a pacientes, con múltiples intensidades y cabezal indicado para mantenimiento post-tratamiento.",
    indications: ["Higiene oral diaria del paciente", "Mantenimiento post-tratamiento periodontal o restaurador"],
    priceCOP: 210000,
    specs: { tipo: "Cepillo sónico recargable" },
  },
];

async function main() {
  console.log("Seeding categories...");
  const categoryIdBySlug = new Map<string, string>();
  for (const category of categories) {
    const created = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, description: category.description },
      create: category,
    });
    categoryIdBySlug.set(category.slug, created.id);
  }

  console.log("Seeding products...");
  for (const product of products) {
    const categoryId = categoryIdBySlug.get(product.categorySlug);
    if (!categoryId) throw new Error(`Unknown category slug: ${product.categorySlug}`);
    await prisma.product.upsert({
      where: { sku: product.sku },
      update: {
        name: product.name,
        categoryId,
        brandLine: product.brandLine,
        description: product.description,
        indications: product.indications,
        priceCOP: product.priceCOP,
        professionalOnly: product.professionalOnly ?? true,
        stockStatus: product.stockStatus ?? "IN_STOCK",
        imageUrl: product.imageUrl,
        specs: product.specs,
      },
      create: {
        sku: product.sku,
        name: product.name,
        categoryId,
        brandLine: product.brandLine,
        description: product.description,
        indications: product.indications,
        priceCOP: product.priceCOP,
        professionalOnly: product.professionalOnly ?? true,
        stockStatus: product.stockStatus ?? "IN_STOCK",
        imageUrl: product.imageUrl,
        specs: product.specs,
      },
    });
  }

  console.log(`Seeded ${categories.length} categories and ${products.length} products.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
