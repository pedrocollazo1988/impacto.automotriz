import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { admT } from "@/lib/admin/textos";
import { PageHeader, Panel } from "@/components/admin/ui";
import MarcasAdmin from "./MarcasAdmin";
export const dynamic = "force-dynamic";

export default async function Marcas() {
  await requirePage("products");
  const { lang } = await getT();
  const tx = admT(lang);
  const marcas = await prisma.brand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } });
  return (
    <>
      <PageHeader title={tx("mar.title")} subtitle={tx("mar.subtitle")} />
      <Panel>
        <MarcasAdmin filas={marcas.map((m) => ({ id: m.id, slug: m.slug, name: m.name, nameEn: m.nameEn ?? "", productos: m._count.products }))} />
      </Panel>
    </>
  );
}
