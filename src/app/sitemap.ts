import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { SITE_URL as site } from "@/lib/seo";

// Se rehace cada hora: generado solo en el build, los productos nuevos no
// entrarían al mapa del sitio hasta el siguiente despliegue.
export const revalidate = 3600;

type Entrada = MetadataRoute.Sitemap[number];

// Páginas fijas, de más a menos importantes para quien busca una pieza.
const FIJAS: [string, number, Entrada["changeFrequency"]][] = [
  ["", 1, "daily"],
  ["/catalogo", 0.9, "daily"],
  ["/ofertas", 0.8, "daily"],
  ["/novedades", 0.7, "daily"],
  ["/marcas-y-modelos", 0.7, "weekly"],
  ["/despiece", 0.7, "weekly"],
  ["/preguntas-frecuentes", 0.6, "monthly"],
  ["/contacto", 0.6, "monthly"],
  ["/servicios", 0.5, "monthly"],
  ["/renta", 0.5, "monthly"],
  ["/transportacion-de-carga", 0.5, "monthly"],
  ["/garantia", 0.5, "monthly"],
  ["/nosotros", 0.5, "monthly"],
  ["/blog", 0.5, "monthly"],
  ["/testimonios", 0.4, "weekly"],
  ["/politicas/envios", 0.3, "yearly"],
  ["/politicas/devoluciones", 0.3, "yearly"],
  ["/politicas/privacidad", 0.2, "yearly"],
  ["/politicas/terminos", 0.2, "yearly"],
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fijas: MetadataRoute.Sitemap = FIJAS.map(([p, priority, changeFrequency]) => ({ url: `${site}${p}`, changeFrequency, priority }));

  try {
    const [products, categories, vehicles] = await Promise.all([
      prisma.product.findMany({ where: { active: true }, select: { slug: true, createdAt: true, images: true } }),
      // Solo categorías con algo a la venta: una categoría vacía es una página
      // sin contenido que Google acaba marcando como «soft 404».
      prisma.category.findMany({ where: { products: { some: { active: true } } }, select: { slug: true } }),
      prisma.vehicle.findMany({
        where: { active: true },
        select: { slug: true, diagrams: { select: { system: { select: { slug: true } } } } },
      }),
    ]);
    return [
      ...fijas,
      ...categories.map((c) => ({ url: `${site}/catalogo?categoria=${c.slug}`, changeFrequency: "weekly" as const, priority: 0.7 })),
      ...products.map((p) => ({
        url: `${site}/producto/${p.slug}`,
        lastModified: p.createdAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
        images: p.images.slice(0, 3).map((i) => (i.startsWith("http") ? i : `${site}${i}`)),
      })),
      ...vehicles.flatMap((v) => [
        { url: `${site}/despiece/${v.slug}`, changeFrequency: "monthly" as const, priority: 0.6 },
        ...v.diagrams.map((d) => ({ url: `${site}/despiece/${v.slug}/${d.system.slug}`, changeFrequency: "monthly" as const, priority: 0.5 })),
      ]),
    ];
  } catch {
    return fijas;
  }
}
