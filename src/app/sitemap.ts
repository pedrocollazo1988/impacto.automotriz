import { FOTOS_DESPIECE } from "@/lib/kvitova-media";
import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { SITE_URL as site } from "@/lib/seo";

// Se arma en cada petición. Como página estática salía del build, y si la base
// no respondía en ese momento (en Hostinger el build abre muchas conexiones a la
// vez) el mapa se quedaba solo con las páginas fijas, sin ningún producto.
export const dynamic = "force-dynamic";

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
  ["/tiendas", 0.6, "weekly"],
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

// Páginas cuyo contenido cambia con el catálogo: su fecha es la del último
// producto publicado.
const CON_CATALOGO = new Set(["", "/catalogo", "/ofertas", "/novedades", "/marcas-y-modelos"]);

// El resto de páginas fijas solo cambia al desplegar una versión nueva, y en
// Hostinger cada despliegue reinicia la app: la hora de arranque sirve de fecha.
const ARRANQUE = new Date();

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fijas = (ultimoProducto: Date): MetadataRoute.Sitemap => FIJAS.map(([p, priority, changeFrequency]) => ({
    url: `${site}${p}`,
    lastModified: CON_CATALOGO.has(p) && ultimoProducto > ARRANQUE ? ultimoProducto : ARRANQUE,
    changeFrequency,
    priority,
  }));

  try {
    const [products, categories, vehicles] = await Promise.all([
      prisma.product.findMany({ where: { active: true }, select: { slug: true, createdAt: true, images: true, category: { select: { slug: true } } } }),
      // Solo categorías con algo a la venta: una categoría vacía es una página
      // sin contenido que Google acaba marcando como «soft 404».
      prisma.category.findMany({ where: { products: { some: { active: true } } }, select: { slug: true } }),
      prisma.vehicle.findMany({
        where: { active: true },
        select: { slug: true, createdAt: true, diagrams: { select: { system: { select: { slug: true } } } } },
      }),
    ]);
    const ultimo = (lista: { createdAt: Date }[]) => lista.reduce((m, p) => (p.createdAt > m ? p.createdAt : m), new Date(0));
    const masNuevo = (fecha: Date) => (fecha > ARRANQUE ? fecha : ARRANQUE);
    return [
      ...fijas(ultimo(products)),
      ...categories.map((c) => ({
        url: `${site}/catalogo?categoria=${c.slug}`,
        lastModified: masNuevo(ultimo(products.filter((p) => p.category?.slug === c.slug))),
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
      ...products.map((p) => ({
        url: `${site}/producto/${p.slug}`,
        lastModified: p.createdAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
        images: (Array.isArray(p.images) ? p.images : []).filter((i): i is string => typeof i === "string" && i.length > 0).slice(0, 3).map((i) => (i.startsWith("http") ? i : `${site}${i}`)),
      })),
      ...vehicles.flatMap((v) => [
        { url: `${site}/despiece/${v.slug}`, lastModified: masNuevo(v.createdAt), changeFrequency: "monthly" as const, priority: 0.6 },
        ...(FOTOS_DESPIECE[v.slug] ? [] : v.diagrams).map((d) => ({ url: `${site}/despiece/${v.slug}/${d.system.slug}`, lastModified: masNuevo(v.createdAt), changeFrequency: "monthly" as const, priority: 0.5 })),
      ]),
    ];
  } catch (e) {
    // Sin la base se sirven al menos las fijas, pero que quede en el registro.
    console.error("[sitemap] no se pudieron leer productos/categorías/vehículos", e);
    return fijas(ARRANQUE);
  }
}
