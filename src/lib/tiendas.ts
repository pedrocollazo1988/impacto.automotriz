// Tiendas (sucursales) y zona del cliente: reglas puras, sin base de datos, que
// comparten el servidor, el panel y los componentes del navegador.
import { z } from "zod";
import { leerCoordenadas } from "./ubicacion";

/** Cookie con el municipio que eligió el visitante (solo su id numérico). */
export const COOKIE_ZONA = "ia_zona";
/** Un año: la zona cambia poco y se puede cambiar desde la cabecera. */
export const ZONA_MAX_AGE = 365 * 24 * 3600;

/** Id de municipio guardado en la cookie, o null si falta o está manipulado. */
export function leerCookieZona(valor: string | undefined | null): number | null {
  const s = (valor ?? "").trim();
  if (!/^\d{1,6}$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

/** Tienda tal como la ven la web y el panel (números, no Decimal). */
export type TiendaPublica = {
  id: number; slug: string; name: string;
  provinceId: number; provinceName: string; municipalityId: number; municipalityName: string;
  address: string; reference: string | null; lat: number | null; lng: number | null;
  phone: string | null; phone2: string | null; whatsapp: string | null; email: string | null;
  hours: string | null; hoursEn: string | null;
  isMain: boolean; pickup: boolean; sortOrder: number;
};

export type AlcanceZona = "municipio" | "provincia" | "ninguna";

/** Zona elegida y las tiendas que le corresponden. */
export type Zona = {
  municipalityId: number; municipalityName: string; provinceId: number; provinceName: string;
  /** Tiendas del municipio; si no hay, las de la provincia; si tampoco, ninguna. */
  tiendas: TiendaPublica[];
  alcance: AlcanceZona;
};

/** Tiendas que atienden un municipio: primero las del propio municipio y, si
 *  no hay, las de su provincia. */
export function tiendasDeZona(tiendas: TiendaPublica[], municipalityId: number, provinceId: number): { tiendas: TiendaPublica[]; alcance: AlcanceZona } {
  const enMunicipio = tiendas.filter((t) => t.municipalityId === municipalityId);
  if (enMunicipio.length) return { tiendas: enMunicipio, alcance: "municipio" };
  const enProvincia = tiendas.filter((t) => t.provinceId === provinceId);
  if (enProvincia.length) return { tiendas: enProvincia, alcance: "provincia" };
  return { tiendas: [], alcance: "ninguna" };
}

/** Orden en que se toman las existencias para un pedido: las tiendas preferidas
 *  (la de recogida o las de la zona), luego la principal y después el resto por
 *  su orden del panel. Sin duplicados. */
export function ordenPreferencia(tiendas: Pick<TiendaPublica, "id" | "isMain" | "sortOrder">[], preferidas: number[]): number[] {
  const ids = new Set(tiendas.map((t) => t.id));
  const salida: number[] = [];
  const meter = (id: number) => { if (ids.has(id) && !salida.includes(id)) salida.push(id); };
  preferidas.forEach(meter);
  tiendas.filter((t) => t.isMain).forEach((t) => meter(t.id));
  [...tiendas].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id).forEach((t) => meter(t.id));
  return salida;
}

export type Reparto = { storeId: number; qty: number }[];

/**
 * Reparte `cantidad` unidades entre las tiendas siguiendo `orden`: se llena
 * primero la preferida y, si no alcanza, las siguientes. Devuelve null si entre
 * todas no hay bastante (el pedido no se puede servir).
 */
export function repartir(cantidad: number, disponibles: { storeId: number; qty: number }[], orden: number[]): Reparto | null {
  if (!Number.isInteger(cantidad) || cantidad <= 0) return [];
  const hay = new Map(disponibles.map((d) => [d.storeId, Math.max(0, d.qty)]));
  const reparto: Reparto = [];
  let falta = cantidad;
  for (const id of orden) {
    if (falta <= 0) break;
    const q = Math.min(hay.get(id) ?? 0, falta);
    if (q > 0) { reparto.push({ storeId: id, qty: q }); falta -= q; }
  }
  return falta > 0 ? null : reparto;
}

/**
 * Ajuste para que la suma de las tiendas iguale el total del producto. Si sobra
 * total, la diferencia entra en la principal; si falta, se quita primero de la
 * principal y luego de las demás (en el orden dado), sin dejar negativos.
 * Devuelve las cantidades nuevas solo de las tiendas que cambian.
 */
export function cuadrar(total: number, filas: { storeId: number; qty: number }[], principal: number, orden: number[]): Map<number, number> {
  const qty = new Map(filas.map((f) => [f.storeId, Math.max(0, f.qty)]));
  const antes = new Map(qty);
  if (!qty.has(principal)) qty.set(principal, 0);
  const suma = [...qty.values()].reduce((a, b) => a + b, 0);
  let diff = Math.max(0, total) - suma;
  if (diff > 0) qty.set(principal, (qty.get(principal) ?? 0) + diff);
  else if (diff < 0) {
    for (const id of [principal, ...orden.filter((x) => x !== principal)]) {
      if (diff >= 0) break;
      const q = qty.get(id) ?? 0;
      const quita = Math.min(q, -diff);
      if (quita > 0) { qty.set(id, q - quita); diff += quita; }
    }
  }
  const cambios = new Map<number, number>();
  for (const [id, q] of qty) if (antes.get(id) !== q) cambios.set(id, q);
  return cambios;
}

/** Lee el reparto guardado en OrderItem.storeAlloc (JSON) sin confiar en su forma. */
export function leerReparto(v: unknown): Reparto | null {
  if (!Array.isArray(v)) return null;
  const r = v
    .map((x) => ({ storeId: Number((x as { storeId?: unknown })?.storeId), qty: Number((x as { qty?: unknown })?.qty) }))
    .filter((x) => Number.isInteger(x.storeId) && x.storeId > 0 && Number.isInteger(x.qty) && x.qty > 0);
  return r.length ? r : null;
}

/** Nivel de existencias para mostrar en la ficha sin asustar ni prometer de más. */
export type NivelStock = "agotado" | "pocas" | "disponible";
export function nivelStock(qty: number, umbral = 3): NivelStock {
  if (qty <= 0) return "agotado";
  return qty <= umbral ? "pocas" : "disponible";
}

/** Solo dígitos, con 53 delante si es un número cubano de 8 cifras. */
export function normalizarWhatsapp(v: string | null | undefined): string | null {
  const d = (v ?? "").replace(/\D/g, "");
  if (!d) return null;
  const n = d.length === 8 ? `53${d}` : d;
  return /^\d{8,15}$/.test(n) ? n : null;
}

/** "tienda-centro-habana": minúsculas, sin acentos ni símbolos, máx. 60. */
export function slugTienda(nombre: string): string {
  return nombre
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 60) || "tienda";
}

const texto = (max: number) => z.string().trim().max(max);
const opcional = (max: number) => texto(max).transform((s) => s || null).nullish();
const TELEFONO = /^\+?[\d\s()-]{6,25}$/;

/** Validación de la ficha de una tienda (panel → API). */
export const TiendaBody = z.object({
  id: z.number().int().positive().optional(),
  name: texto(120).min(3),
  municipalityId: z.number().int().positive(),
  address: texto(300).min(5),
  reference: opcional(200),
  /** "22.81, -82.76" o un enlace de Google Maps; vacío = sin pin. */
  pin: texto(600).optional(),
  phone: opcional(30).refine((v) => !v || TELEFONO.test(v), "telefono"),
  phone2: opcional(30).refine((v) => !v || TELEFONO.test(v), "telefono"),
  whatsapp: opcional(25).refine((v) => !v || normalizarWhatsapp(v) !== null, "whatsapp"),
  email: opcional(160).refine((v) => !v || z.string().email().safeParse(v).success, "email"),
  hours: opcional(160),
  hoursEn: opcional(160),
  isMain: z.boolean().default(false),
  pickup: z.boolean().default(true),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(0),
});
export type TiendaInput = z.infer<typeof TiendaBody>;

/** Coordenadas del pin escrito en el panel, o null. Un texto que no se entiende
 *  es un error (mejor avisar que guardar un mapa vacío sin decir nada). */
export function pinDeTexto(pin: string | undefined): { lat: number; lng: number } | null | "invalido" {
  const s = (pin ?? "").trim();
  if (!s) return null;
  const c = leerCoordenadas(s);
  return c ? { lat: Math.round(c.lat * 1e6) / 1e6, lng: Math.round(c.lon * 1e6) / 1e6 } : "invalido";
}
