import { prisma } from "@/lib/prisma";
import { PageHeader, EmptyState, Panel } from "@/components/admin/ui";
import { getT } from "@/lib/i18n";
import TablaResenas from "./TablaResenas";
export const dynamic = "force-dynamic";
export default async function Resenas() {
  const { t } = await getT();
  const rs = await prisma.review.findMany({ orderBy: { id: "desc" }, take: 5000, include: { product: { select: { id: true, name: true } }, customer: { select: { name: true, email: true } } } });
  const filas = rs.map((r) => ({ id: r.id, createdAt: r.createdAt.toISOString(), productId: r.product.id, product: r.product.name, customer: r.customer.name, email: r.customer.email ?? "", rating: r.rating, comment: r.comment, visible: r.visible }));
  return (
    <>
      <PageHeader title={t("adm.resenas.title")} subtitle={t(rs.length === 1 ? "adm.resenas.subtitleOne" : "adm.resenas.subtitleMany").replace("{n}", String(rs.length))} />
      {!rs.length ? <EmptyState icon="star" title={t("adm.resenas.emptyTitle")} hint={t("adm.resenas.emptyHint")} /> : <Panel><TablaResenas filas={filas} exportName={t("adm.resenas.title")} /></Panel>}
    </>);
}
