import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { admT } from "@/lib/admin/textos";
import { PageHeader } from "@/components/admin/ui";
import ContenidoEditor from "@/components/admin/ContenidoEditor";
import NumeracionPedidos from "@/components/admin/NumeracionPedidos";
import { SECCIONES_AJUSTES } from "@/lib/contenido-orden";
import { datosEditor } from "@/lib/admin/contenido-editor";

export const dynamic = "force-dynamic";

// Ajustes de la tienda que antes estaban escondidos en la «vista avanzada» de
// Contenido: los datos de la MIPYME de la prefactura y la caducidad del carrito.
// Arriba, la numeración de pedidos por año.
export default async function Ajustes({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const u = await requirePage("content");
  const { lang } = await getT();
  const tx = admT(lang);
  const { s } = await searchParams;
  const [datos, ultimo] = await Promise.all([
    datosEditor((k) => SECCIONES_AJUSTES.includes(k)),
    prisma.order.findFirst({ orderBy: { createdAt: "desc" }, select: { id: true } }),
  ]);
  return (
    <>
      <PageHeader
        title={tx("aj.title")}
        subtitle={tx("aj.subtitle")}
        actions={ultimo ? <a href={`/admin/pedidos/${ultimo.id}/prefactura`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">{tx("aj.seeInvoice")}</a> : <Link href="/admin/pedidos" className="btn btn-ghost btn-sm">{tx("nav.orders")}</Link>}
      />
      <NumeracionPedidos editable={u.role === "ADMIN" || u.role === "MANAGER"} />
      <ContenidoEditor {...datos} inicial={s ?? "facturacion"} />
    </>
  );
}
