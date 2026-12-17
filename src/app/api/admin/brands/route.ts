import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit, errorPanel, handle, requireAdmin } from "@/lib/auth";
import { invalidarCacheCatalogo, slugify } from "@/lib/catalog";

// Marcas del catálogo: renombrar, poner el nombre en inglés, crear, unir dos
// marcas repetidas («Mann» y «Mann-Filter») y borrar las que no tienen productos.

const Nombre = z.string().trim().min(1).max(60);
const Guardar = z.object({ id: z.number().int().positive().optional(), name: Nombre, nameEn: z.string().trim().max(60).nullish() });
const Unir = z.object({ action: z.literal("unir"), fromId: z.number().int().positive(), toId: z.number().int().positive() });

export const GET = handle(async (req: Request) => {
  await requireAdmin(req, "products");
  const marcas = await prisma.brand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } });
  return Response.json(marcas.map((m) => ({ id: m.id, slug: m.slug, name: m.name, nameEn: m.nameEn, productos: m._count.products })));
});

export const POST = handle(async (req: Request) => {
  const u = await requireAdmin(req, "products");
  const raw = await req.json();
  if (raw?.action === "unir") {
    const { fromId, toId } = Unir.parse(raw);
    if (fromId === toId) throw await errorPanel(400, "Elige dos marcas distintas.", "Choose two different brands.");
    const [de, a] = await Promise.all([prisma.brand.findUnique({ where: { id: fromId } }), prisma.brand.findUnique({ where: { id: toId } })]);
    if (!de || !a) throw await errorPanel(404, "Marca no encontrada", "Brand not found");
    // Los productos pasan a la marca que se queda; la repetida, ya vacía, se borra.
    const [movidos] = await prisma.$transaction([
      prisma.product.updateMany({ where: { brandId: fromId }, data: { brandId: toId } }),
      prisma.brand.delete({ where: { id: fromId } }),
    ]);
    invalidarCacheCatalogo();
    await audit(u, "marca.unir", `${de.name} → ${a.name} (${movidos.count})`);
    return Response.json({ ok: true, movidos: movidos.count });
  }
  const b = Guardar.parse(raw);
  const slug = slugify(b.name);
  if (!slug) throw await errorPanel(400, "Escribe un nombre válido.", "Enter a valid name.");
  const choca = await prisma.brand.findFirst({ where: { slug, ...(b.id ? { NOT: { id: b.id } } : {}) } });
  if (choca) throw await errorPanel(409, `Ya existe la marca «${choca.name}». Usa «Unir» si son la misma.`, `The brand “${choca.name}” already exists. Use “Merge” if they are the same.`);
  const data = { name: b.name, slug, nameEn: b.nameEn?.trim() || null };
  const fila = b.id ? await prisma.brand.update({ where: { id: b.id }, data }) : await prisma.brand.create({ data });
  invalidarCacheCatalogo();
  await audit(u, b.id ? "marca.editar" : "marca.crear", fila.name);
  return Response.json(fila);
});

export const DELETE = handle(async (req: Request) => {
  const u = await requireAdmin(req, "products");
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) throw await errorPanel(400, "Marca inválida", "Invalid brand");
  const m = await prisma.brand.findUnique({ where: { id }, include: { _count: { select: { products: true } } } });
  if (!m) throw await errorPanel(404, "Marca no encontrada", "Brand not found");
  if (m._count.products) throw await errorPanel(409, "Esta marca tiene productos: únela con otra en lugar de borrarla.", "This brand has products: merge it with another instead of deleting it.");
  await prisma.brand.delete({ where: { id } });
  invalidarCacheCatalogo();
  await audit(u, "marca.eliminar", m.name);
  return Response.json({ ok: true });
});
