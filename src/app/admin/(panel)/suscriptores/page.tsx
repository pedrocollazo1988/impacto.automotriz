import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { admT } from "@/lib/admin/textos";
import { PageHeader, Panel } from "@/components/admin/ui";
import SuscriptoresAdmin from "./SuscriptoresAdmin";
export const dynamic = "force-dynamic";

export default async function Suscriptores() {
  await requirePage("email");
  const { lang } = await getT();
  const tx = admT(lang);
  const [subs, provincias] = await Promise.all([
    prisma.subscriber.findMany({ orderBy: { createdAt: "desc" }, take: 20000, include: { province: { select: { name: true } } } }),
    prisma.province.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const activos = subs.filter((s) => s.status === "ACTIVE").length;
  return (
    <>
      <PageHeader title={tx("sus.title")} subtitle={tx("sus.subtitle", { n: activos, total: subs.length })} />
      <Panel>
        <SuscriptoresAdmin
          provincias={provincias}
          filas={subs.map((s) => ({
            id: s.id, email: s.email, name: s.name ?? "", province: s.province?.name ?? "", status: s.status, lang: s.lang,
            source: s.source ?? "", createdAt: s.createdAt.toISOString(), consentAt: s.consentAt.toISOString(),
            tags: Array.isArray(s.tags) ? (s.tags as unknown[]).map(String).join(", ") : "",
          }))}
        />
      </Panel>
    </>
  );
}
