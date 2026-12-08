import type { Metadata } from "next";

// Utilidades de metadatos compartidas por las páginas públicas.

export const SITE_URL = (process.env.PUBLIC_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** URL absoluta: los datos estructurados no resuelven rutas relativas. */
export const urlAbsoluta = (ruta: string) => (/^https?:\/\//.test(ruta) ? ruta : `${SITE_URL}${ruta.startsWith("/") ? "" : "/"}${ruta}`);

/** Recorta un texto para la meta descripción sin dejar una palabra partida. */
export function recortar(texto: string, max = 155): string {
  const limpio = texto.replace(/\s+/g, " ").trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  const espacio = corte.lastIndexOf(" ");
  return `${(espacio > max * 0.6 ? corte.slice(0, espacio) : corte).replace(/[\s,.;:·-]+$/, "")}…`;
}

const IMAGEN_OG = { url: "/brand/logo.png", width: 480, height: 435, alt: "Impacto Automotriz" };

/**
 * Metadatos de una página indexable: título, descripción, URL canónica y la
 * tarjeta para compartir. Next sustituye openGraph entero en cada página, así
 * que aquí se repite la imagen para que el enlace compartido no salga sin ella.
 */
export function metaPagina({ ruta, titulo, descripcion, imagenes }: { ruta: string; titulo: string; descripcion?: string; imagenes?: string[] }): Metadata {
  const desc = descripcion ? recortar(descripcion) : undefined;
  const images = imagenes?.length ? imagenes.slice(0, 1).map((url) => ({ url, alt: titulo })) : [IMAGEN_OG];
  return {
    title: titulo,
    ...(desc ? { description: desc } : {}),
    alternates: { canonical: ruta },
    openGraph: { type: "website", siteName: "Impacto Automotriz", url: ruta, title: titulo, ...(desc ? { description: desc } : {}), images },
    twitter: { card: imagenes?.length ? "summary_large_image" : "summary", title: titulo, ...(desc ? { description: desc } : {}), images: images.map((i) => i.url) },
  };
}

/** Migas de pan para schema.org (BreadcrumbList). */
export function migas(pasos: { nombre: string; ruta: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: pasos.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.nombre, item: urlAbsoluta(p.ruta) })),
  };
}

/** Serializa JSON-LD sin permitir que un texto cierre la etiqueta <script>. */
export const jsonLd = (datos: unknown) => JSON.stringify(datos).replace(/</g, "\\u003c");
