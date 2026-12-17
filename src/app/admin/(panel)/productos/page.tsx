import Link from "next/link";
import { prisma } from "@/lib/prisma";
import Icon from "@/components/brand/Icon";
import { PageHeader, Panel, EmptyState } from "@/components/admin/ui";
import TablaProductos, { type FilaProductoAdmin } from "./TablaProductos";
import { puedeEliminarProducto, requirePage } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { admT } from "@/lib/admin/textos";

function primeraFoto(imgs: unknown): string | null {
  const a = Array.isArray(imgs) ? imgs : [];
  const f = a.find((x) => typeof x === "string" && x);
  return typeof f === "string" ? f : null;
}
export const dynamic = "force-dynamic";

export default async function Productos({ searchParams }: { searchParams: Promise<{ existencias?: string; visibilidad?: string; marca?: string }> }) {
  const sp = await searchParams;
  const inicial: Record<string, string> = {};
  if (sp.existencias === "out" || sp.existencias === "low") inicial.stock = sp.existencias;
  if (sp.visibilidad === "off") inicial.visible = "off";
  if (sp.marca) inicial.brand = sp.marca.slice(0, 60);
  const { t, lang } = await getT();
  const tx = admT(lang);
  const u = await requirePage("products");
  // Producto con sus relaciones: categoría, marca, sistema del despiece,
  // variantes, unidades vendidas (pedidos no cancelados) y valoración media.
  const [ps, vendidas, valoraciones] = await Promise.all([
    prisma.product.findMany({
      // También los ocultos: se ven con el filtro «Visibilidad» y se pueden volver a mostrar.
      orderBy: { stock: "asc" },
      select: {
        id: true, sku: true, active: true, images: true, slug: true, name: true, priceUsd: true, compareAtUsd: true, stock: true, lowStockAt: true, weekProduct: true, featured: true, views: true,
        category: { select: { name: true } }, brand: { select: { name: true } }, system: { select: { name: true } },
        _count: { select: { variants: true } },
      },
    }),
    prisma.orderItem.groupBy({ by: ["productId"], _sum: { qty: true }, where: { order: { status: { not: "CANCELED" } } } }),
    prisma.review.groupBy({ by: ["productId"], _avg: { rating: true }, _count: { _all: true }, where: { visible: true } }),
  ]);
  const vend = new Map(vendidas.map((v) => [v.productId, v._sum.qty ?? 0]));
  const val = new Map(valoraciones.map((v) => [v.productId, { avg: v._avg.rating ?? 0, n: v._count._all }]));
  const activos = ps.filter((p) => p.active).length;
  const ocultos = ps.length - activos;
  const filas: FilaProductoAdmin[] = ps.map((p) => ({
    id: p.id,
    active: p.active,
    slug: p.slug,
    image: primeraFoto(p.images),
    sku: p.sku,
    name: p.name,
    category: p.category.name,
    brand: p.brand?.name ?? "",
    system: p.system?.name ?? "",
    priceUsd: Number(p.priceUsd),
    compareAtUsd: p.compareAtUsd ? Number(p.compareAtUsd) : null,
    stock: p.stock,
    lowStockAt: p.lowStockAt,
    weekProduct: p.weekProduct,
    featured: p.featured,
    variants: p._count.variants,
    sold: vend.get(p.id) ?? 0,
    rating: val.get(p.id)?.avg ?? null,
    reviews: val.get(p.id)?.n ?? 0,
    views: p.views,
  }));
  return (
    <>
      <PageHeader title={t("adm.prod.title")} subtitle={`${activos} ${t(activos === 1 ? "adm.prod.activeOne" : "adm.prod.activeMany")}${ocultos ? ` · ${tx("pro.hiddenCount", { n: ocultos })}` : ""}`}
        actions={<>
          <Link className="btn btn-ghost btn-sm" href="/admin/productos/importar"><Icon name="layers" size={15} /> {t("adm.prod.bulkCsv")}</Link>
          <Link className="btn btn-primary btn-sm" href="/admin/productos/nuevo"><Icon name="plus" size={15} /> {t("adm.prod.new")}</Link>
        </>} />
      <Panel>
        {!ps.length ? (
          <EmptyState icon="cube" title={t("adm.prod.emptyTitle")} hint={t("adm.prod.emptyHint")} />
        ) : (
          <TablaProductos filas={filas} puedeEliminar={puedeEliminarProducto(u)} inicial={inicial} />
        )}
      </Panel>
    </>);
}
