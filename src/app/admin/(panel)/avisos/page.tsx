import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { admT } from "@/lib/admin/textos";
import { PageHeader, Panel } from "@/components/admin/ui";
import AvisosAdmin from "./AvisosAdmin";
export const dynamic = "force-dynamic";

export default async function Avisos() {
  await requirePage("products");
  const { lang } = await getT();
  const tx = admT(lang);
  const avisos = await prisma.stockAlert.findMany({ orderBy: { createdAt: "desc" }, take: 20000 });
  // productId se guarda como texto (id numérico del producto).
  const ids = [...new Set(avisos.map((a) => Number(a.productId)).filter((n) => Number.isInteger(n) && n > 0))];
  const productos = ids.length ? await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, sku: true, stock: true, active: true } }) : [];
  const porId = new Map(productos.map((p) => [String(p.id), p]));
  const pendientes = avisos.filter((a) => !a.notifiedAt).length;
  return (
    <>
      <PageHeader title={tx("avi.title")} subtitle={tx("avi.subtitle", { n: pendientes })} />
      <Panel>
        <AvisosAdmin
          filas={avisos.map((a) => {
            const p = porId.get(a.productId);
            return {
              id: a.id, email: a.email, lang: a.lang, createdAt: a.createdAt.toISOString(), notifiedAt: a.notifiedAt?.toISOString() ?? null,
              productId: p?.id ?? null, product: p?.name ?? `#${a.productId}`, sku: p?.sku ?? "", stock: p?.stock ?? 0, active: p?.active ?? false,
            };
          })}
        />
      </Panel>
    </>
  );
}
