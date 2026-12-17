import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { searchProductIds, getCategoriesCached } from "@/lib/catalog";
import { getLang } from "@/lib/i18n";
import { nombreCategoria, nombreMarca, nombreProducto } from "@/lib/datos-i18n";

// Búsqueda predictiva de la cabecera: mientras el cliente escribe se le
// enseñan las primeras piezas (foto, nombre y precio) y las categorías que
// coinciden, sin salir de la página. Usa la misma búsqueda que /catalogo, así
// lo que se sugiere es lo mismo que luego sale en la lista completa.
const MAX = 6;

const sinAcentos = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ productos: [], categorias: [], total: 0 });
  const lang = await getLang();
  const [ids, categorias] = await Promise.all([
    searchProductIds(q).catch(() => [] as number[]),
    getCategoriesCached().catch(() => []),
  ]);
  const filas = ids.length
    ? await prisma.product.findMany({
        where: { id: { in: ids }, active: true },
        // Primero lo que hay en existencia, luego lo más visto.
        orderBy: [{ stock: "desc" }, { views: "desc" }],
        take: MAX,
        select: { slug: true, sku: true, name: true, nameEn: true, priceUsd: true, compareAtUsd: true, images: true, stock: true, brand: { select: { name: true, nameEn: true } } },
      })
    : [];
  const aguja = sinAcentos(q);
  const cats = categorias
    .filter((c) => c._count.products > 0 && (sinAcentos(c.name).includes(aguja) || sinAcentos(nombreCategoria(c, lang)).includes(aguja)))
    .slice(0, 4)
    .map((c) => ({ slug: c.slug, nombre: nombreCategoria(c, lang), n: c._count.products }));
  return NextResponse.json(
    {
      total: ids.length,
      categorias: cats,
      productos: filas.map((p) => ({
        slug: p.slug,
        sku: p.sku,
        nombre: nombreProducto(p, lang),
        marca: p.brand ? nombreMarca(p.brand, lang) : null,
        precio: Number(p.priceUsd),
        antes: p.compareAtUsd != null && Number(p.compareAtUsd) > Number(p.priceUsd) ? Number(p.compareAtUsd) : null,
        foto: p.images[0] ?? null,
        stock: p.stock,
      })),
    },
    { headers: { "Cache-Control": "private, max-age=30" } },
  );
}
