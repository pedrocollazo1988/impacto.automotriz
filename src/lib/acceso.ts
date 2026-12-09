/**
 * Abre la ventana de Entrar / Crear cuenta desde cualquier parte de la tienda
 * (pedido de Pedro, dic 2026: nada de saltar a /cuenta para iniciar sesión).
 * La escucha AccesoGlobal, que vive una sola vez en el layout de la tienda.
 */
export type OpcionesAcceso = { next?: string; aviso?: "clave" };
export const EVENTO_ACCESO = "ia:acceso";

export function abrirAcceso(opciones: OpcionesAcceso = {}) {
  window.dispatchEvent(new CustomEvent<OpcionesAcceso>(EVENTO_ACCESO, { detail: opciones }));
}

/** Solo rutas internas: evita que ?next= mande al cliente a otro sitio. */
export const rutaSegura = (r?: string | null) => (r && r.startsWith("/") && !r.startsWith("//") ? r : undefined);
