import type { Seccion } from "./contenido";
import { panelTexto } from "./contenido-en";

// Orden en el que el visitante recorre la web. El editor del panel usa esta
// lista para que los bloques aparezcan agrupados por página y en el mismo
// orden que el contenido real.
export const ORDEN_WEB = [
  "portada-hero",
  "portada-confianza",
  "portada-accesos",
  "portada-valor",
  "portada-categorias",
  "portada-destacados",
  "portada-ofertas",
  "portada-novedades",
  "portada-marcas",
  "portada-pasos",
  "portada-cta",
  "catalogo-hero",
  "ofertas-hero",
  "ofertas-vacio",
  "marcas-hero",
  "despiece-hero",
  "servicios-postventa",
  "servicios-lineas",
  "renta-hero",
  "renta-modalidades",
  "renta-cta",
  "nosotros-valores",
  "nosotros-cifras",
  "nosotros-cta",
  "contacto-datos",
  "contacto-mapa",
  "contacto-redes",
  "faq",
  "garantia-hero",
  "garantia-plazos",
  "novedades-hero",
  "novedades-vacio",
  "testimonios-hero",
  "testimonios-vacio",
  "blog-hero",
  "blog-guias",
  "blog-articulos",
  "blog-boletin",
  "blog-ventana",
  "carga-hero",
  "carga-servicios",
  "carga-cta",
  "politicas-envios",
  "politicas-devoluciones",
  "politicas-privacidad",
  "politicas-terminos",
  "menu-principal",
  "menu-empresa",
  "facturacion",
  "carrito-config",
] as const;

const posicion = new Map<string, number>(ORDEN_WEB.map((key, i) => [key, i]));

export function ordenarSecciones(secciones: Seccion[]): Seccion[] {
  return [...secciones].sort((a, b) => {
    const pa = posicion.get(a.key) ?? Number.MAX_SAFE_INTEGER;
    const pb = posicion.get(b.key) ?? Number.MAX_SAFE_INTEGER;
    return pa === pb ? a.label.localeCompare(b.label, "es") : pa - pb;
  });
}

export function grupoDe(seccion: Seccion, lang = "es"): string {
  return panelTexto(seccion.label, lang).split(" · ")[0] || "General";
}

/** Secciones que no son texto de la web sino ajustes de la tienda: van en su
 *  propia página del panel («Prefactura y carrito»), no en «Contenido». */
export const SECCIONES_AJUSTES = ["facturacion", "carrito-config"];

export type Area = "home" | "shop" | "services" | "company" | "help" | "menus" | "settings" | "other";

const AREAS: [Area, string[]][] = [
  ["home", ["portada-"]],
  ["shop", ["catalogo-", "ofertas-", "novedades-", "marcas-", "despiece-"]],
  ["services", ["servicios-", "renta-", "carga-"]],
  ["company", ["nosotros-", "contacto-", "testimonios-", "blog-"]],
  ["help", ["faq", "garantia-", "politicas-"]],
  ["menus", ["menu-"]],
  ["settings", SECCIONES_AJUSTES],
];

/** Zona del panel en la que se agrupa una sección (por la página que edita). */
export function areaDe(key: string): Area {
  for (const [area, prefijos] of AREAS) if (prefijos.some((p) => key === p || key.startsWith(p))) return area;
  return "other";
}
