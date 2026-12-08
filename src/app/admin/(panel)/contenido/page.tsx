import type { Metadata } from "next";
import Link from "next/link";
import { can, requirePage, textoPanel } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { admT } from "@/lib/admin/textos";
import { PageHeader } from "@/components/admin/ui";
import ContenidoEditor from "@/components/admin/ContenidoEditor";
import { SECCIONES_AJUSTES } from "@/lib/contenido-orden";
import { datosEditor } from "@/lib/admin/contenido-editor";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("meta.adminContenido") };
}

export default async function ContenidoPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const u = await requirePage("content");
  const { lang } = await getT();
  const tx = admT(lang);
  const { s } = await searchParams;
  const datos = await datosEditor((k) => !SECCIONES_AJUSTES.includes(k));

  return (
    <>
      <PageHeader
        title={await textoPanel("Contenido de la web", "Website content")}
        subtitle={await textoPanel(
          "Textos, servicios, datos de contacto y preguntas frecuentes, en español y en inglés. Los cambios se publican al guardar.",
          "Texts, services, contact details and frequently asked questions, in Spanish and English. Changes go live when you save.",
        )}
        actions={can(u, "content") ? <Link href="/admin/ajustes" className="btn btn-ghost btn-sm">{tx("con.goSettings")}</Link> : undefined}
      />
      <ContenidoEditor {...datos} inicial={s} ayuda={tx("con.help")} />
    </>
  );
}
