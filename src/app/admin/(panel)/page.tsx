import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { can, requirePage } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { pagoTexto } from "@/lib/pagos-i18n";
import { admT } from "@/lib/admin/textos";
import { calcularKpis, periodoDe, resumirVentas, type PedidoVenta } from "@/lib/admin/ventas";
import { PageHeader } from "@/components/admin/ui";
import VentasPanel from "./VentasPanel";
import Pendientes from "@/components/admin/Pendientes";
import { numeroPedido } from "@/lib/numeracion";
export const dynamic = "force-dynamic";

type Busqueda = Promise<{ p?: string; desde?: string; hasta?: string }>;

export default async function Inicio({ searchParams }: { searchParams: Busqueda }) {
  const u = await requirePage("orders");
  // Quien no ve informes (almacén) entra directo a la lista de pedidos.
  if (!can(u, "reports")) redirect("/admin/pedidos");
  const { lang } = await getT();
  const tx = admT(lang);
  const sp = await searchParams;
  const periodo = periodoDe(sp.p, sp.desde, sp.hasta);

  const [filas, provincias] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: periodo.anteriorInicio, lt: periodo.fin } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, number: true, code: true, createdAt: true, status: true, paid: true, totalUsd: true, discountUsd: true, shippingUsd: true,
        paymentMethod: true, paymentMethodName: true, customerName: true,
        items: { select: { productId: true, name: true, qty: true, unitUsd: true, product: { select: { category: { select: { name: true } } } } } },
        delivery: { select: { methodName: true, provinceId: true } },
      },
    }),
    prisma.province.findMany({ select: { id: true, name: true } }),
  ]);
  const prov = new Map(provincias.map((p) => [p.id, p.name]));
  const pedidos: PedidoVenta[] = filas.map((o) => ({
    id: o.id,
    number: numeroPedido(o),
    createdAt: o.createdAt,
    status: o.status,
    paid: o.paid,
    totalUsd: Number(o.totalUsd),
    discountUsd: Number(o.discountUsd),
    shippingUsd: Number(o.shippingUsd),
    payment: pagoTexto(o.paymentMethodName ?? o.paymentMethod, lang),
    delivery: o.delivery?.methodName ?? null,
    province: o.delivery ? prov.get(o.delivery.provinceId) ?? null : null,
    customerName: o.customerName,
    items: o.items.map((i) => ({ productId: i.productId, name: i.name, qty: i.qty, unitUsd: Number(i.unitUsd), category: i.product?.category?.name ?? "—" })),
  }));
  const actuales = pedidos.filter((o) => o.createdAt >= periodo.inicio);
  const anteriores = pedidos.filter((o) => o.createdAt < periodo.inicio);
  const resumen = resumirVentas(actuales, periodo.inicio, periodo.fin, { lang, sinEntrega: tx("v.none") });
  const previo = anteriores.length ? calcularKpis(anteriores) : null;
  const recientes = actuales.slice(0, 8).map((o) => ({ id: o.id, number: o.number, createdAt: o.createdAt.toISOString(), customerName: o.customerName, totalUsd: o.totalUsd, status: o.status, paid: o.paid, payment: o.payment }));
  const detalle = actuales.map((o) => ({
    number: o.number, createdAt: o.createdAt.toISOString(), customerName: o.customerName, status: o.status, paid: o.paid,
    totalUsd: o.totalUsd, discountUsd: o.discountUsd, shippingUsd: o.shippingUsd, payment: o.payment, delivery: o.delivery ?? "", province: o.province ?? "",
    units: o.items.reduce((s, i) => s + i.qty, 0),
  }));

  return (
    <>
      <Pendientes u={u} lang={lang} />
      <PageHeader title={tx("v.title")} subtitle={tx("v.subtitle")} />
      <VentasPanel
        periodo={{ clave: periodo.clave, desde: periodo.desde, hasta: periodo.hasta }}
        resumen={resumen}
        previo={previo}
        recientes={recientes}
        detalle={detalle}
      />
    </>
  );
}
