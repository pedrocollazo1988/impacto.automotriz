import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLang } from "@/lib/i18n";
import { descripcionProducto, nombreCategoria, nombreMarca, nombreProducto } from "@/lib/datos-i18n";

// Datos para la «vista rápida» de una tarjeta (?slug=) y para la fila de
// «Vistos recientemente» (?slugs=a,b,c). Solo productos activos.
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const lang = await getLang();
  const lista = (params.get("slugs") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12);

  if (lista.length) {
    const filas = await prisma.product.findMany({
      where: { slug: { in: lista }, active: true },
      select: { slug: true, sku: true, name: true, nameEn: true, priceUsd: true, compareAtUsd: true, images: true, stock: true, brand: { select: { name: true, nameEn: true } } },
    });
    const porSlug = new Map(filas.map((p) => [p.slug, p]));
    return NextResponse.json({
      productos: lista.map((s) => porSlug.get(s)).filter((p): p is NonNullable<typeof p> => !!p).map((p) => ({
        slug: p.slug,
        nombre: nombreProducto(p, lang),
        marca: p.brand ? nombreMarca(p.brand, lang) : null,
        precio: Number(p.priceUsd),
        antes: p.compareAtUsd != null && Number(p.compareAtUsd) > Number(p.priceUsd) ? Number(p.compareAtUsd) : null,
        foto: p.images[0] ?? null,
        stock: p.stock,
      })),
    });
  }

  const slug = (params.get("slug") ?? "").trim();
  if (!slug) return NextResponse.json({ error: "slug" }, { status: 400 });
  const p = await prisma.product.findFirst({
    where: { slug, active: true },
    select: {
      id: true, slug: true, sku: true, name: true, nameEn: true, description: true, descriptionEn: true,
      priceUsd: true, compareAtUsd: true, images: true, stock: true,
      brand: { select: { name: true, nameEn: true } },
      category: { select: { slug: true, name: true, nameEn: true } },
      variants: { select: { id: true, name: true, priceUsd: true, stock: true }, orderBy: { id: "asc" } },
    },
  });
  if (!p) return NextResponse.json({ error: "404" }, { status: 404 });
  const desc = descripcionProducto(p, lang).trim();
  return NextResponse.json({
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    nombre: nombreProducto(p, lang),
    descripcion: desc.length > 320 ? `${desc.slice(0, 317).trimEnd()}…` : desc,
    marca: p.brand ? nombreMarca(p.brand, lang) : null,
    categoria: p.category ? { slug: p.category.slug, nombre: nombreCategoria(p.category, lang) } : null,
    precio: Number(p.priceUsd),
    antes: p.compareAtUsd != null && Number(p.compareAtUsd) > Number(p.priceUsd) ? Number(p.compareAtUsd) : null,
    fotos: p.images.slice(0, 6),
    stock: p.stock,
    variantes: p.variants.map((v) => ({ id: v.id, name: v.name, priceUsd: v.priceUsd != null ? Number(v.priceUsd) : null, stock: v.stock })),
  });
}
