import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";
import { buscarSeccion, componer, type Item } from "./contenido";
import { REDES_PERFILES, type Enlace, type Red } from "./site";

// Enlaces de los menús editables. La cabecera y el pie solo necesitan href y
// etiqueta, así que se leen aparte del resto del contenido y se cachean con el
// mismo tag: al guardar una sección en el panel se refrescan al instante.

const TAG = "contenido";

const esHrefSeguro = (href: string) => /^\/(?!\/)/.test(href) || /^https?:\/\//i.test(href);

const enlaceDe = (it: Item): Enlace[] => {
  const label = it.titulo?.trim();
  const href = it.href?.trim() ?? "";
  // Solo rutas internas o http(s): un enlace guardado no debe poder inyectar
  // `javascript:` en la cabecera.
  if (!label || !esHrefSeguro(href)) return [];
  return [{ href, label }];
};

async function leerMenu(key: string): Promise<Enlace[]> {
  const seccion = buscarSeccion(key);
  if (!seccion) return [];
  const porDefecto = (seccion.defecto.items ?? []).flatMap(enlaceDe);
  try {
    const fila = await prisma.contentBlock.findFirst({ where: { key, lang: "es" } });
    if (!fila) return porDefecto;
    const enlaces = componer(seccion, fila).items.flatMap(enlaceDe);
    return enlaces.length ? enlaces : porDefecto;
  } catch {
    // Sin base de datos (o con la tabla aún sin crear) la web sigue navegable.
    return porDefecto;
  }
}

const menuCached = unstable_cache((key: string) => leerMenu(key), ["menu-web"], {
  revalidate: 3600,
  tags: [TAG],
});

async function leer(key: string): Promise<Enlace[]> {
  try {
    return await menuCached(key);
  } catch {
    // Fuera del runtime de Next (pruebas, scripts) no hay caché incremental.
    return leerMenu(key);
  }
}

export const getMenuPrincipal = () => leer("menu-principal");
export const getMenuEmpresa = () => leer("menu-empresa");

// Perfiles de redes sociales: los del panel («Redes sociales») mandan; si el
// panel no tiene nada, los de src/lib/site.ts. Solo se aceptan enlaces del
// dominio de cada red, para que un error al pegar no lleve a otra web.
const DOMINIOS: Record<Red["red"], RegExp> = {
  instagram: /^(www\.)?instagram\.com$/i,
  facebook: /^((www|m|web)\.)?(facebook\.com|fb\.com)$/i,
};

export function normalizarRed(red: Red["red"], valor: string | undefined | null): string {
  const bruto = (valor ?? "").trim();
  if (!bruto) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(bruto) ? bruto : `https://${bruto}`);
    if (!DOMINIOS[red].test(url.hostname) || url.pathname.replace(/\/+$/, "") === "") return "";
    url.protocol = "https:";
    return url.toString();
  } catch {
    return "";
  }
}

async function leerRedes(): Promise<Red[]> {
  const fijas = REDES_PERFILES.map((r) => ({ ...r, url: normalizarRed(r.red, r.url) }));
  const seccion = buscarSeccion("contacto-redes");
  try {
    const fila = seccion ? await prisma.contentBlock.findFirst({ where: { key: "contacto-redes", lang: "es" } }) : null;
    const b = fila && seccion ? componer(seccion, fila) : null;
    const delPanel: Record<Red["red"], string> = {
      instagram: normalizarRed("instagram", b?.eyebrow),
      facebook: normalizarRed("facebook", b?.title),
    };
    return fijas.map((r) => ({ ...r, url: delPanel[r.red] || r.url })).filter((r) => r.url);
  } catch {
    return fijas.filter((r) => r.url);
  }
}

const redesCached = unstable_cache(() => leerRedes(), ["redes-web"], { revalidate: 3600, tags: [TAG] });

export async function getRedes(): Promise<Red[]> {
  try {
    return await redesCached();
  } catch {
    return leerRedes();
  }
}
