import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ProductForm from "../ProductForm";
import { PageHeader, PanelPad } from "@/components/admin/ui";
import HistorialProducto from "@/components/admin/HistorialProducto";
import { getT } from "@/lib/i18n";
import { numeroPedido } from "@/lib/numeracion";
export const dynamic = "force-dynamic";
export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getT();
  const p = await prisma.product.findUnique({ where: { id: Number((await params).id) }, include: { fits: true, category: true, brand: true, variants: { where: { active: true } } } });
  if (!p) notFound();
  const [c, b, movs, tiendas, stockTiendas] = await Promise.all([
    prisma.category.findMany(),
    prisma.brand.findMany(),
    prisma.productMovement.findMany({ where: { productId: p.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.store.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { municipality: { select: { name: true } } } }),
    prisma.storeStock.findMany({ where: { productId: p.id }, select: { storeId: true, qty: true } }),
  ]);
  // El historial guarda el número interno; se muestra el código del año (2026-0001).
  const ids = [...new Set(movs.map((m) => m.orderId).filter((x): x is string => !!x))];
  const pedidos = ids.length ? await prisma.order.findMany({ where: { id: { in: ids } }, select: { id: true, number: true, code: true } }) : [];
  const codigo = new Map(pedidos.map((o) => [o.id, numeroPedido(o)]));
  const movimientos = movs.map((m) => ({ ...m, orderNumber: m.orderId ? codigo.get(m.orderId) ?? (m.orderNumber != null ? String(m.orderNumber) : null) : null }));
  return (
    <>
      <PageHeader title={t("adm.prod.editTitle")} subtitle={p.name} />
      <PanelPad>
        <ProductForm tiendas={tiendas.map((x) => ({ id: x.id, name: x.name, municipalityName: x.municipality.name, active: x.active, isMain: x.isMain }))} stockTiendas={stockTiendas} categories={c.map((x) => x.name)} brands={b.map((x) => x.name)} blob={!!process.env.BLOB_READ_WRITE_TOKEN} initial={{
          id: p.id, sku: p.sku, name: p.name, description: p.description, nameEn: p.nameEn, descriptionEn: p.descriptionEn, priceUsd: Number(p.priceUsd), compareAtUsd: p.compareAtUsd ? Number(p.compareAtUsd) : null, stock: p.stock, lowStockAt: p.lowStockAt,
          variants: p.variants.map((v) => ({ sku: v.sku, name: v.name, priceUsd: v.priceUsd != null ? Number(v.priceUsd) : null, stock: v.stock })),
          images: p.images, videos: p.videos, model3dUrl: p.model3dUrl, model3dVideo: p.model3dVideo,
          spin360Frames: p.spin360Frames, spin360Video: p.spin360Video,
          viewerMode: p.viewerMode, specs: (p.specs ?? null) as Record<string, string> | null, specsEn: (p.specsEn ?? null) as Record<string, string> | null, featured: p.featured, weekProduct: p.weekProduct, active: p.active, categoryName: p.category.name, brandName: p.brand?.name ?? "",
          fits: p.fits.map(({ make, model, yearFrom, yearTo }) => ({ make, model, yearFrom, yearTo })) }} />
        <div className="mt-6">
          <HistorialProducto movimientos={movimientos} stock={p.stock} creadoEn={p.createdAt} />
        </div>
      </PanelPad>
    </>
  );
}
