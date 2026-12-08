import { prisma } from "@/lib/prisma";
import { SECCIONES } from "@/lib/contenido";
import { componerSecciones, type FilaContenido, type IdiomaContenido } from "@/lib/contenido-server";
import { ordenarSecciones } from "@/lib/contenido-orden";

/** Datos que necesita el editor para un grupo de secciones (los dos idiomas). */
export async function datosEditor(claves: (k: string) => boolean) {
  const filas = ((await prisma.contentBlock.findMany()) as unknown as FilaContenido[]).filter((f) => claves(f.key));
  // El editor trabaja con los dos idiomas a la vez: cada uno con lo guardado y,
  // donde no haya fila, con el texto de fábrica (traducido si es inglés) para
  // que se vea lo que la web muestra ahora mismo.
  const deIdioma = (lang: IdiomaContenido) =>
    componerSecciones(filas.filter((f) => (f.lang === "en" ? "en" : "es") === lang), lang);
  return {
    secciones: ordenarSecciones(SECCIONES.filter((s) => claves(s.key))),
    valores: { es: deIdioma("es"), en: deIdioma("en") },
    defectos: { es: componerSecciones([], "es"), en: componerSecciones([], "en") },
    guardadas: {
      es: filas.filter((f) => f.lang !== "en").map((f) => f.key),
      en: filas.filter((f) => f.lang === "en").map((f) => f.key),
    },
  };
}

