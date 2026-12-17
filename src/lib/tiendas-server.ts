// Tiendas en el servidor: lectura con caché, zona del visitante y las
// operaciones de existencias por tienda. La regla que todo respeta:
//   Product.stock = suma de StoreStock.qty del producto (si hay tiendas).
// Product.stock sigue siendo lo que se puede vender; las filas dicen dónde está.
import { cache } from "react";
import { cookies } from "next/headers";
import { revalidateTag, unstable_cache } from "next/cache";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";
import {
  COOKIE_ZONA, cuadrar, leerCookieZona, ordenPreferencia, repartir, tiendasDeZona,
  type Reparto, type TiendaPublica, type Zona,
} from "./tiendas";

export const TIENDAS_TAG = "tiendas";
type Db = PrismaClient | Prisma.TransactionClient;

const num = (v: unknown) => (v == null ? null : Number(v));

type FilaTienda = Prisma.StoreGetPayload<{ include: { province: { select: { name: true } }; municipality: { select: { name: true } } } }>;
export function aPublica(s: FilaTienda): TiendaPublica {
  return {
    id: s.id, slug: s.slug, name: s.name,
    provinceId: s.provinceId, provinceName: s.province.name, municipalityId: s.municipalityId, municipalityName: s.municipality.name,
    address: s.address, reference: s.reference, lat: num(s.lat), lng: num(s.lng),
    phone: s.phone, phone2: s.phone2, whatsapp: s.whatsapp, email: s.email, hours: s.hours, hoursEn: s.hoursEn,
    isMain: s.isMain, pickup: s.pickup, sortOrder: s.sortOrder,
  };
}

const incluir = { province: { select: { name: true } }, municipality: { select: { name: true } } } as const;

/** Tiendas activas, en el orden del panel (la principal primero si empatan). */
export const getTiendasActivas = unstable_cache(
  async (): Promise<TiendaPublica[]> => {
    const filas = await prisma.store.findMany({ where: { active: true }, include: incluir, orderBy: [{ sortOrder: "asc" }, { isMain: "desc" }, { name: "asc" }] });
    return filas.map(aPublica);
  },
  ["tiendas-activas"],
  { tags: [TIENDAS_TAG], revalidate: 300 },
);

export function invalidarTiendas() {
  revalidateTag(TIENDAS_TAG);
  revalidateTag("producto");
}

/** Zona que eligió el visitante (cookie) con sus tiendas. Una consulta por petición. */
export const getZona = cache(async (): Promise<Zona | null> => {
  const id = leerCookieZona((await cookies()).get(COOKIE_ZONA)?.value);
  if (!id) return null;
  const mun = await prisma.municipality.findUnique({ where: { id }, include: { province: { select: { id: true, name: true } } } }).catch(() => null);
  if (!mun) return null;
  const todas = await getTiendasActivas().catch(() => [] as TiendaPublica[]);
  const { tiendas, alcance } = tiendasDeZona(todas, mun.id, mun.provinceId);
  return { municipalityId: mun.id, municipalityName: mun.name, provinceId: mun.province.id, provinceName: mun.province.name, tiendas, alcance };
});

/** Unidades de cada producto en las tiendas de la zona (solo las que tienen). */
export const getExistenciasZona = cache(async (): Promise<Map<number, number> | null> => {
  const zona = await getZona();
  if (!zona || !zona.tiendas.length) return null;
  const filas = await prisma.storeStock.groupBy({
    by: ["productId"], where: { storeId: { in: zona.tiendas.map((t) => t.id) }, qty: { gt: 0 } }, _sum: { qty: true },
  });
  return new Map(filas.map((f) => [f.productId, f._sum.qty ?? 0]));
});

/** Existencias de un producto en cada tienda activa (0 si no tiene fila). */
export async function existenciasPorTienda(productId: number): Promise<{ tienda: TiendaPublica; qty: number }[]> {
  const [tiendas, filas] = await Promise.all([
    getTiendasActivas(),
    prisma.storeStock.findMany({ where: { productId }, select: { storeId: true, qty: true } }),
  ]);
  const qty = new Map(filas.map((f) => [f.storeId, f.qty]));
  return tiendas.map((t) => ({ tienda: t, qty: qty.get(t.id) ?? 0 }));
}

// ───────── Operaciones de existencias (dentro de transacciones) ─────────

async function tiendasParaStock(db: Db) {
  // Las inactivas también cuentan aquí: no pueden quedarse con unidades
  // «fantasma» que el total sí vende. El panel no deja desactivar una tienda
  // con existencias; esto es la red de seguridad.
  return db.store.findMany({ select: { id: true, isMain: true, active: true, sortOrder: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
}

/** Tienda principal: la marcada como tal o, si no hay, la primera activa. */
function principalDe(tiendas: { id: number; isMain: boolean; active: boolean }[]): number | null {
  return (tiendas.find((t) => t.isMain && t.active) ?? tiendas.find((t) => t.active) ?? tiendas[0])?.id ?? null;
}

/**
 * Deja las filas del producto sumando exactamente Product.stock: lo que sobra
 * va a la tienda principal y lo que falta se quita primero de ella. Se llama
 * tras cualquier cambio de existencias que no sabe de tiendas (importación,
 * variantes, devoluciones antiguas). Sin tiendas no hace nada.
 */
export async function cuadrarTiendas(db: Db, productId: number): Promise<void> {
  const tiendas = await tiendasParaStock(db);
  const principal = principalDe(tiendas);
  if (principal == null) return;
  const [prod, filas] = await Promise.all([
    db.product.findUnique({ where: { id: productId }, select: { stock: true } }),
    db.storeStock.findMany({ where: { productId }, select: { storeId: true, qty: true } }),
  ]);
  if (!prod) return;
  const orden = ordenPreferencia(tiendas.filter((t) => t.active), []);
  const resto = tiendas.filter((t) => !t.active).map((t) => t.id);
  const cambios = cuadrar(prod.stock, filas, principal, [...orden, ...resto]);
  for (const [storeId, qty] of cambios) {
    await db.storeStock.upsert({ where: { storeId_productId: { storeId, productId } }, update: { qty }, create: { storeId, productId, qty } });
  }
}

/** Crea en la tienda principal la fila de los productos que aún no tienen
 *  ninguna (p. ej. al crear la primera tienda). Devuelve cuántos repartió. */
export async function asegurarFilasTiendas(db: Db = prisma): Promise<number> {
  const tiendas = await tiendasParaStock(db);
  const principal = principalDe(tiendas);
  if (principal == null) return 0;
  const sinFila = await db.product.findMany({ where: { storeStock: { none: {} } }, select: { id: true, stock: true } });
  if (!sinFila.length) return 0;
  await db.storeStock.createMany({ data: sinFila.map((p) => ({ storeId: principal, productId: p.id, qty: Math.max(0, p.stock) })), skipDuplicates: true });
  return sinFila.length;
}

/**
 * Descuenta una venta de las tiendas, empezando por las preferidas. Product.stock
 * ya se descontó antes (y comprobó el total). Devuelve el reparto que se guarda
 * en la línea del pedido, o null si no hay tiendas. Lanza si las filas no
 * alcanzan (otra compra se llevó las unidades a la vez).
 */
export async function descontarDeTiendas(db: Db, productId: number, cantidad: number, preferidas: number[]): Promise<Reparto | null> {
  const tiendas = await tiendasParaStock(db);
  if (!tiendas.length) return null;
  let filas = await db.storeStock.findMany({ where: { productId }, select: { storeId: true, qty: true } });
  const suma = filas.reduce((a, f) => a + f.qty, 0);
  const prod = await db.product.findUnique({ where: { id: productId }, select: { stock: true } });
  // El total ya está descontado: las filas deben sumar total + cantidad.
  if (prod && suma !== prod.stock + cantidad) {
    const principal = principalDe(tiendas);
    if (principal != null) {
      const cambios = cuadrar(prod.stock + cantidad, filas, principal, tiendas.map((t) => t.id));
      for (const [storeId, qty] of cambios) {
        await db.storeStock.upsert({ where: { storeId_productId: { storeId, productId } }, update: { qty }, create: { storeId, productId, qty } });
      }
      filas = await db.storeStock.findMany({ where: { productId }, select: { storeId: true, qty: true } });
    }
  }
  const activas = tiendas.filter((t) => t.active);
  const orden = [...ordenPreferencia(activas, preferidas), ...tiendas.filter((t) => !t.active).map((t) => t.id)];
  const reparto = repartir(cantidad, filas, orden);
  if (!reparto) throw new Error("SIN_EXISTENCIAS_TIENDA");
  for (const r of reparto) {
    const u = await db.storeStock.updateMany({ where: { storeId: r.storeId, productId, qty: { gte: r.qty } }, data: { qty: { decrement: r.qty } } });
    if (u.count === 0) throw new Error("SIN_EXISTENCIAS_TIENDA");
  }
  return reparto;
}

/**
 * Devuelve unidades a las tiendas de las que salieron (cancelación o
 * devolución). Product.stock ya se incrementó antes. Sin reparto guardado
 * (pedidos antiguos), cuadrarTiendas las pone en la principal.
 */
export async function devolverATiendas(db: Db, productId: number, reparto: Reparto | null): Promise<void> {
  if (reparto?.length) {
    const existentes = new Set((await db.store.findMany({ where: { id: { in: reparto.map((r) => r.storeId) } }, select: { id: true } })).map((s) => s.id));
    for (const r of reparto) {
      if (!existentes.has(r.storeId)) continue; // tienda borrada: lo recoge cuadrar
      await db.storeStock.upsert({
        where: { storeId_productId: { storeId: r.storeId, productId } },
        update: { qty: { increment: r.qty } }, create: { storeId: r.storeId, productId, qty: r.qty },
      });
    }
  }
  await cuadrarTiendas(db, productId);
}

/**
 * Fija las existencias de un producto tienda por tienda (formulario del panel).
 * Las tiendas que no vienen en la lista conservan lo que tenían. Devuelve el
 * total nuevo (suma de todas las filas).
 */
export async function fijarExistenciasTiendas(db: Db, productId: number, filas: { storeId: number; qty: number }[]): Promise<number> {
  const ids = new Set((await db.store.findMany({ select: { id: true } })).map((s) => s.id));
  for (const f of filas) {
    if (!ids.has(f.storeId)) continue;
    const qty = Math.max(0, Math.floor(f.qty));
    await db.storeStock.upsert({ where: { storeId_productId: { storeId: f.storeId, productId } }, update: { qty }, create: { storeId: f.storeId, productId, qty } });
  }
  const suma = await db.storeStock.aggregate({ where: { productId }, _sum: { qty: true } });
  return suma._sum.qty ?? 0;
}

/** ¿Hay alguna tienda creada? (con tiendas, el stock se reparte por tienda). */
export async function hayTiendas(db: Db = prisma): Promise<boolean> {
  return (await db.store.count()) > 0;
}
