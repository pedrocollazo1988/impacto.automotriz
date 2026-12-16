import { DICCIONARIO, type Idioma } from "./i18n-dict";

// Qué textos del diccionario viajan al navegador. El layout raíz los manda en
// el HTML de cada página (dentro del payload de React), así que todo lo que va
// ahí lo paga cada visita y cada agente de IA que lee la portada: antes eran
// ~51 KB de textos en cada página, la mayoría sin uso en ella.

/**
 * Prefijos que solo usan componentes de servidor (con getT): metadatos, SEO y
 * páginas sin interactividad. El navegador no los necesita nunca.
 */
export const SOLO_SERVIDOR = [
  "seo", "meta", "blog", "blog2", "cargo", "contact", "rent", "nf", "brands", "card",
  "policy", "services", "faq", "cat2", "common", "deals", "about", "news", "home2", "reviews2",
] as const;

/**
 * Prefijos que solo hacen falta en una sección: se añaden con <TextosSeccion>
 * en el layout de esa ruta. La ruta es la carpeta bajo src/app/(store).
 * El panel (/admin) recibe el diccionario completo.
 */
export const POR_SECCION: Record<string, string> = {
  parts: "despiece",
  cripto: "pedido",
  cuenta: "cuenta",
  dir: "cuenta",
  ord: "cuenta",
  warranty: "garantia",
  track: "rastrear-pedido",
  checkout: "checkout",
  checkout2: "checkout",
};

const prefijo = (k: string) => k.slice(0, k.indexOf("."));

/** Diccionario del idioma con el español de respaldo para lo que falte. */
const completo = (lang: Idioma) => (lang === "es" ? DICCIONARIO.es : { ...DICCIONARIO.es, ...DICCIONARIO.en });

const fuera = new Set<string>([...SOLO_SERVIDOR, ...Object.keys(POR_SECCION), "adm"]);

/** Textos que van en todas las páginas de la tienda. */
export function diccionarioGlobal(lang: Idioma): Record<string, string> {
  return Object.fromEntries(Object.entries(completo(lang)).filter(([k]) => !fuera.has(prefijo(k))));
}

/** Textos de una sección (los prefijos de POR_SECCION que apuntan a ella). */
export function diccionarioSeccion(lang: Idioma, seccion: string): Record<string, string> {
  const suyos = new Set(Object.entries(POR_SECCION).filter(([, s]) => s === seccion).map(([p]) => p));
  return Object.fromEntries(Object.entries(completo(lang)).filter(([k]) => suyos.has(prefijo(k))));
}

/** Todo menos lo que solo usa el servidor: para el panel. */
export function diccionarioPanel(lang: Idioma): Record<string, string> {
  const servidor = new Set<string>(SOLO_SERVIDOR);
  return Object.fromEntries(Object.entries(completo(lang)).filter(([k]) => !servidor.has(prefijo(k))));
}
