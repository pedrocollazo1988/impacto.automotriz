import ZoneRulesEditor from "@/components/ZoneRulesEditor";
import EntregasExtras from "@/components/admin/EntregasExtras";
import { PageHeader } from "@/components/admin/ui";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { getT } from "@/lib/i18n";
export const dynamic = "force-dynamic";

export default async function Page() {
  await requirePage("logistics");
  const { t } = await getT();
  const provs = await prisma.province.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, municipalities: { select: { id: true, name: true }, orderBy: { name: "asc" } } } });
  return (
    <>
      <PageHeader title={t("adm.envios.title")} subtitle={t("adm.envios.subtitle")} />
      <div className="space-y-6">
        <ZoneRulesEditor />
        <EntregasExtras provs={provs} />
      </div>
    </>
  );
}
