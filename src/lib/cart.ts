export const MAX_CANTIDAD = 99;

/** Cantidad que se puede guardar: nunca supera el stock ni el máximo del carrito. */
export function cantidadPermitida(cantidad: number, stock: number): number {
  const tope = Math.max(0, Math.min(MAX_CANTIDAD, Math.floor(stock)));
  return Math.max(0, Math.min(tope, Math.floor(cantidad)));
}

export type LineaGuardada = { productId: number; variantId: number | null; qty: number };

const aEntero = (v: unknown): number => {
  if (typeof v === "number") return Number.isInteger(v) ? v : NaN;
  if (typeof v === "string" && v.trim() !== "") { const n = Number(v); return Number.isInteger(n) ? n : NaN; }
  return NaN;
};

export type LecturaCarrito = { items: LineaGuardada[]; descartadas: number };

/**
 * Lee el carrito guardado en el navegador. Acepta la forma antigua (números
 * como texto): un carrito que no se puede leer es un carrito perdido y el
 * visitante no tiene forma de vaciarlo. Devuelve además cuántas entradas se
 * descartaron, para poder avisar en la vista en vez de vaciarla en silencio.
 */
export function leerCarrito(guardado: unknown): LecturaCarrito {
  if (guardado == null) return { items: [], descartadas: 0 };
  if (!Array.isArray(guardado)) return { items: [], descartadas: 1 };
  const salida: LineaGuardada[] = [];
  let descartadas = 0;
  for (const bruto of guardado) {
    const x = (bruto ?? {}) as { productId?: unknown; qty?: unknown; variantId?: unknown };
    const productId = aEntero(x.productId);
    const qty = aEntero(x.qty);
    const variantId = x.variantId == null || x.variantId === "" ? null : aEntero(x.variantId);
    const rota = !Number.isInteger(productId) || productId <= 0 || !Number.isInteger(qty) || qty < 1 || (variantId !== null && !Number.isInteger(variantId));
    if (rota) { descartadas++; continue; }
    const previa = salida.find((l) => l.productId === productId && l.variantId === variantId);
    if (previa) previa.qty = Math.min(MAX_CANTIDAD, previa.qty + qty);
    else salida.push({ productId, variantId, qty: Math.min(MAX_CANTIDAD, qty) });
  }
  return { items: salida, descartadas };
}

export const normalizarCarrito = (guardado: unknown): LineaGuardada[] => leerCarrito(guardado).items;
