import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit, can, errorPanel, handle, requireAdmin } from "@/lib/auth";
import { pinDeTexto, normalizarWhatsapp, slugTienda, TiendaBody } from "@/lib/tiendas";
import { asegurarFilasTiendas, invalidarTiendas } from "@/lib/tiendas-server";
import { invalidarCacheCatalogo } from "@/lib/catalog";

// Tiendas (sucursales): ficha con dirección, mapa y contactos, y el traspaso de
// existencias entre ellas. La ficha la gestiona quien lleva la logística; mover
// unidades es cosa de quien lleva los productos.

const unidadesDe = async (storeId: number) =>
  (await prisma.storeStock.aggregate({ where: { storeId }, _sum: { qty: true } }))._sum.qty ?? 0;

export const GET = handle(async (req: Request) => {
  await requireAdmin(req, "logistics");
  const [tiendas, sumas, conStock] = await Promise.all([
    prisma.store.findMany({ include: { province: { select: { name: true } }, municipality: { select: { name: true } } }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.storeStock.groupBy({ by: ["storeId"], _sum: { qty: true } }),
    prisma.storeStock.groupBy({ by: ["storeId"], where: { qty: { gt: 0 } }, _count: { productId: true } }),
  ]);
  const u = new Map(sumas.map((s) => [s.storeId, s._sum.qty ?? 0]));
  const p = new Map(conStock.map((s) => [s.storeId, s._count.productId]));
  return Response.json(tiendas.map((t) => ({
    ...t, lat: t.lat == null ? null : Number(t.lat), lng: t.lng == null ? null : Number(t.lng),
    provinceName: t.province.name, municipalityName: t.municipality.name,
    unidades: u.get(t.id) ?? 0, productos: p.get(t.id) ?? 0,
  })));
});

const Traspaso = z.object({
  action: z.literal("traspaso"),
  fromId: z.number().int().positive(),
  toId: z.number().int().positive(),
  /** Sin producto: se mueven todas las existencias de la tienda de origen. */
  productId: z.number().int().positive().optional(),
  qty: z.number().int().positive().max(1_000_000).optional(),
});

async function traspasar(req: Request, raw: unknown) {
  const u = await requireAdmin(req, "products");
  const b = Traspaso.parse(raw);
  if (b.fromId === b.toId) throw await errorPanel(422, "Elige dos tiendas distintas.", "Choose two different stores.");
  const [de, a] = await Promise.all([prisma.store.findUnique({ where: { id: b.fromId } }), prisma.store.findUnique({ where: { id: b.toId } })]);
  if (!de || !a) throw await errorPanel(404, "Tienda no encontrada.", "Store not found.");
  if (!a.active) throw await errorPanel(422, "La tienda de destino está desactivada.", "The destination store is inactive.");
  const movidos = await prisma.$transaction(async (tx) => {
    const filas = await tx.storeStock.findMany({
      where: { storeId: de.id, qty: { gt: 0 }, ...(b.productId ? { productId: b.productId } : {}) },
      include: { product: { select: { name: true, sku: true, stock: true } } },
    });
    if (b.productId && b.qty && (filas[0]?.qty ?? 0) < b.qty) throw await errorPanel(409, `En ${de.name} solo hay ${filas[0]?.qty ?? 0} unidades.`, `${de.name} only has ${filas[0]?.qty ?? 0} units.`);
    let total = 0;
    for (const f of filas) {
      const qty = b.productId && b.qty ? b.qty : f.qty;
      const r = await tx.storeStock.updateMany({ where: { storeId: de.id, productId: f.productId, qty: { gte: qty } }, data: { qty: { decrement: qty } } });
      if (!r.count) throw await errorPanel(409, "Las existencias cambiaron mientras se movían. Vuelve a intentarlo.", "Stock changed while moving it. Try again.");
      await tx.storeStock.upsert({ where: { storeId_productId: { storeId: a.id, productId: f.productId } }, update: { qty: { increment: qty } }, create: { storeId: a.id, productId: f.productId, qty } });
      await tx.productMovement.create({ data: {
        productId: f.productId, productName: f.product.name, sku: f.product.sku, kind: "TRASPASO", delta: 0,
        stockBefore: f.product.stock, stockAfter: f.product.stock, detail: `${qty} u.: ${de.name} → ${a.name}`, actor: u.name, source: "admin",
      } });
      total += qty;
    }
    return total;
  });
  await audit(u, "tienda.traspaso", `${de.name} → ${a.name}: ${movidos} u.${b.productId ? ` (producto ${b.productId})` : ""}`);
  invalidarTiendas(); invalidarCacheCatalogo();
  return Response.json({ ok: true, movidos });
}

export const POST = handle(async (req: Request) => {
  const raw = await req.json();
  if (raw && typeof raw === "object" && (raw as { action?: unknown }).action === "traspaso") return traspasar(req, raw);
  const u = await requireAdmin(req, "logistics");
  const b = TiendaBody.parse(raw);
  const pin = pinDeTexto(b.pin);
  if (pin === "invalido") throw await errorPanel(422, "No se entiende la ubicación del mapa. Pega «latitud, longitud» (p. ej. 22.8136, -82.7623) o un enlace de Google Maps que las lleve.", "The map location isn't valid. Paste “latitude, longitude” (e.g. 22.8136, -82.7623) or a Google Maps link that contains them.");
  const mun = await prisma.municipality.findUnique({ where: { id: b.municipalityId }, select: { id: true, provinceId: true } });
  if (!mun) throw await errorPanel(422, "Elige la provincia y el municipio de la tienda.", "Choose the store's province and municipality.");
  const anterior = b.id ? await prisma.store.findUnique({ where: { id: b.id } }) : null;
  if (b.id && !anterior) throw await errorPanel(404, "Tienda no encontrada.", "Store not found.");

  const totalTiendas = await prisma.store.count();
  // La primera tienda es la principal: recibe todas las existencias actuales.
  const isMain = b.isMain || totalTiendas === 0;
  if (anterior?.isMain && !b.isMain) throw await errorPanel(409, "Siempre tiene que haber una tienda principal. Marca otra como principal y esta dejará de serlo.", "There must always be a main store. Mark another one as main and this one will stop being it.");
  if (isMain && !b.active) throw await errorPanel(409, "La tienda principal no se puede desactivar.", "The main store can't be deactivated.");
  if (anterior && anterior.active && !b.active && await unidadesDe(anterior.id) > 0) {
    throw await errorPanel(409, "Esta tienda todavía tiene existencias. Muévelas a otra tienda antes de desactivarla.", "This store still has stock. Move it to another store before deactivating it.");
  }

  const datos = {
    name: b.name, provinceId: mun.provinceId, municipalityId: mun.id, address: b.address, reference: b.reference ?? null,
    lat: pin ? pin.lat : null, lng: pin ? pin.lng : null,
    phone: b.phone ?? null, phone2: b.phone2 ?? null, whatsapp: normalizarWhatsapp(b.whatsapp), email: b.email?.toLowerCase() ?? null,
    hours: b.hours ?? null, hoursEn: b.hoursEn ?? null, isMain, pickup: b.pickup, active: b.active, sortOrder: b.sortOrder,
  };
  const tienda = await prisma.$transaction(async (tx) => {
    if (isMain) await tx.store.updateMany({ where: { isMain: true, ...(anterior ? { id: { not: anterior.id } } : {}) }, data: { isMain: false } });
    if (anterior) return tx.store.update({ where: { id: anterior.id }, data: datos });
    const base = slugTienda(b.name);
    const usados = new Set((await tx.store.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((s) => s.slug));
    let slug = base; for (let n = 2; usados.has(slug); n++) slug = `${base}-${n}`;
    return tx.store.create({ data: { ...datos, slug } });
  });
  // Con la primera tienda, todo el stock que había pasa a ella.
  const repartidos = await asegurarFilasTiendas();
  await audit(u, anterior ? "tienda.editar" : "tienda.crear", `${tienda.name}${repartidos ? ` · ${repartidos} productos asignados` : ""}`);
  invalidarTiendas(); invalidarCacheCatalogo();
  return Response.json({ ok: true, id: tienda.id, puedeMover: can(u, "products") });
});

export const DELETE = handle(async (req: Request) => {
  const u = await requireAdmin(req, "logistics");
  const id = z.coerce.number().int().positive().parse(new URL(req.url).searchParams.get("id"));
  const t = await prisma.store.findUnique({ where: { id } });
  if (!t) throw await errorPanel(404, "Tienda no encontrada.", "Store not found.");
  if (t.isMain) throw await errorPanel(409, "La tienda principal no se puede eliminar.", "The main store can't be deleted.");
  if (await unidadesDe(id) > 0) throw await errorPanel(409, "Esta tienda todavía tiene existencias. Muévelas a otra tienda antes de eliminarla.", "This store still has stock. Move it to another store before deleting it.");
  if (await prisma.orderDelivery.count({ where: { storeId: id } }) > 0) {
    throw await errorPanel(409, "Hay pedidos que se recogen en esta tienda: desactívala en lugar de eliminarla para conservar el historial.", "Some orders are picked up at this store: deactivate it instead of deleting it to keep the history.");
  }
  await prisma.store.delete({ where: { id } }); // sus filas de StoreStock (todas a 0) se borran en cascada
  await audit(u, "tienda.eliminar", t.name);
  invalidarTiendas(); invalidarCacheCatalogo();
  return Response.json({ ok: true });
});
