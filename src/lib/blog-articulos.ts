import { BLOG_ARTICLES, type BlogArticle } from "@/lib/blog";
import { enContenido } from "@/lib/contenido-en";
import type { Item } from "@/lib/contenido";

// Guías del blog armadas con lo guardado en el panel. Las usan la página del
// blog y el bloque «Del blog» de la portada.

export const formatearFecha = (iso: string, idioma: "es" | "en") => {
  const fecha = new Date(iso);
  if (!iso || Number.isNaN(fecha.getTime())) return iso;
  return new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(fecha);
};

const slugSeguro = (texto: string, respaldo: string) => {
  const slug = texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || respaldo;
};

const slugDeMarca = (marca: string) => slugSeguro(marca, "");

const separar = (texto: string | undefined, separador: RegExp) =>
  (texto ?? "")
    .split(separador)
    .map((linea) => linea.trim())
    .filter(Boolean);

/** Convierte los elementos guardados en el panel en artículos, cayendo en la guía
 *  de fábrica (por slug) para lo que el editor no tenga. */
export function articulosDesdeItems(items: Item[], lang: string): BlogArticle[] {
  const fabrica = new Map(BLOG_ARTICLES.map((a) => [a.slug, a]));
  const usados = new Set<string>();
  return items.map((it, i) => {
    const base = it.href ? fabrica.get(it.href.trim()) : undefined;
    const baseSlug = slugSeguro(it.href?.trim() || base?.slug || "", `guia-${i + 1}`);
    let slug = baseSlug;
    let sufijo = 2;
    while (usados.has(slug)) slug = `${baseSlug}-${sufijo++}`;
    usados.add(slug);
    const marca = it.marca?.trim() || base?.brand || "";
    const marcaEditada = !!it.marca?.trim() && it.marca.trim() !== base?.brand;
    const minutos = Number.parseInt(it.lectura ?? "", 10);
    const parrafos = separar(it.parrafos, /\n\s*\n/);
    const puntos = separar(it.puntos, /\r?\n/);
    return {
      slug,
      title: enContenido(it.titulo?.trim() || base?.title || "", lang),
      excerpt: enContenido(it.texto?.trim() || base?.excerpt || "", lang),
      date: it.fecha?.trim() || base?.date || "",
      brand: marca,
      image: it.imagen || base?.image || "/products/brake-pad.webp",
      imageAlt: enContenido(base?.imageAlt || it.titulo?.trim() || marca, lang),
      readingTime: Number.isFinite(minutos) && minutos > 0 ? minutos : base?.readingTime ?? 0,
      paragraphs: (parrafos.length ? parrafos : base?.paragraphs ?? []).map((x) => enContenido(x, lang)),
      highlights: (puntos.length ? puntos : base?.highlights ?? []).map((x) => enContenido(x, lang)),
      brandLinks: base?.brandLinks.length && !marcaEditada
        ? base.brandLinks
        : marca
          ? [{ name: marca, slug: slugDeMarca(marca) }]
          : [],
    };
  });
}
