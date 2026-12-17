import { prisma } from "@/lib/prisma";
import ProductForm from "../ProductForm";
import { PageHeader, PanelPad } from "@/components/admin/ui";
import { getT } from "@/lib/i18n";
export const dynamic = "force-dynamic";
export default async function Nuevo() {
  const { t } = await getT();
  const [c, b, tiendas] = await Promise.all([
    prisma.category.findMany(), prisma.brand.findMany(),
    prisma.store.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { municipality: { select: { name: true } } } }),
  ]);
  return (
    <>
      <PageHeader title={t("adm.prod.new")} subtitle={t("adm.prod.newSubtitle")} />
      <PanelPad><ProductForm tiendas={tiendas.map((x) => ({ id: x.id, name: x.name, municipalityName: x.municipality.name, active: x.active, isMain: x.isMain }))} categories={c.map((x) => x.name)} brands={b.map((x) => x.name)} blob={!!process.env.BLOB_READ_WRITE_TOKEN} /></PanelPad>
    </>
  );
}
