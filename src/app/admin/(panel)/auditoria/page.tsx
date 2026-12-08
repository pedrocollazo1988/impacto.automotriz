import { prisma } from "@/lib/prisma";
import { PageHeader, Panel, EmptyState } from "@/components/admin/ui";
import { getT } from "@/lib/i18n";
import { admT } from "@/lib/admin/textos";
import { motivoTexto } from "@/lib/pedido-i18n";
import TablaActividad from "./TablaActividad";
export const dynamic = "force-dynamic";
export default async function Auditoria() {
  const { lang, t } = await getT();
  const logs = await prisma.auditLog.findMany({ orderBy: { id: "desc" }, take: 2000 });
  const filas = logs.map((l) => ({ id: l.id, createdAt: l.createdAt.toISOString(), staffName: l.staffName, action: l.action, detail: l.detail ? motivoTexto(l.detail, lang) : "" }));
  return (
    <>
      <PageHeader title={t("adm.actividad.title")} subtitle={admT(lang)("act.subtitle")} />
      <Panel>
        {!logs.length ? <EmptyState icon="clock" title={t("adm.actividad.emptyTitle")} hint={t("adm.actividad.emptyHint")} /> : <TablaActividad filas={filas} />}
      </Panel>
    </>);
}
