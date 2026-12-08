import { getContenidoCached } from "./contenido-server";
import { SITE } from "./site";
import { ubicacion, type Ubicacion } from "./ubicacion";

/** Ubicación de la tienda tal como la dejó el panel ("Contacto · mapa"). Se lee
 *  siempre de la versión en español: la dirección y el pin no se traducen. */
export async function getUbicacionTienda(lang: "es" | "en" = "es"): Promise<Ubicacion> {
  const todo = await getContenidoCached().catch(() => null);
  const mapa = todo?.es["contacto-mapa"];
  return ubicacion(mapa?.subtitle?.trim() || SITE.direccion, mapa?.eyebrow, lang);
}
