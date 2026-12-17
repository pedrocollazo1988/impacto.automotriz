import { estadoDe } from "@/lib/cripto-server";
import { REDES } from "@/lib/cripto";
import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { pagoTexto } from "@/lib/pagos-i18n";
import { admT } from "@/lib/admin/textos";
import { PageHeader, Panel } from "@/components/admin/ui";
import TablaPedidos, { type FilaPedido } from "./TablaPedidos";
import { numeroPedido } from "@/lib/numeracion";
export const dynamic = "force-dynamic";

// Límite de filas que viajan al navegador. La tabla filtra y pagina en el
// cliente; con más pedidos que esto conviene paginar en el servidor.
const MAX = 5000;

export default async function Pedidos({ searchParams }: { searchParams: Promise<{ q?: string; estado?: string; cobro?: string }> }) {
  const u = await requirePage("orders");
  const { lang } = await getT();
  const tx = admT(lang);
  const { q, estado, cobro } = await searchParams;
  const inicial: Record<string, string> = {};
  if (estado && /^[A-Z_]{3,20}$/.test(estado)) inicial.status = estado;
  if (cobro === "0" || cobro === "1") inicial.paid = cobro;
  const [orders, provincias, municipios] = await Promise.all([
    prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      take: MAX,
      include: { items: { select: { id: true, name: true, qty: true, unitUsd: true } }, delivery: true, cripto: true },
    }),
    prisma.province.findMany({ select: { id: true, name: true } }),
    prisma.municipality.findMany({ select: { id: true, name: true } }),
  ]);
  const prov = new Map(provincias.map((p) => [p.id, p.name]));
  const mun = new Map(municipios.map((m) => [m.id, m.name]));
  const filas: FilaPedido[] = orders.map((o) => ({
    id: o.id,
    number: numeroPedido(o),
    createdAt: o.createdAt.toISOString(),
    customerName: o.customerName,
    customerEmail: o.customerEmail,
    customerPhone: o.customerPhone,
    customerId: o.customerId,
    items: o.items.map((i) => ({ id: i.id, name: i.name, qty: i.qty, unitUsd: Number(i.unitUsd) })),
    units: o.items.reduce((s, i) => s + i.qty, 0),
    subtotalUsd: Number(o.subtotalUsd),
    discountUsd: Number(o.discountUsd),
    shippingUsd: Number(o.shippingUsd),
    totalUsd: Number(o.totalUsd),
    payment: pagoTexto(o.paymentMethodName ?? o.paymentMethod, lang),
    paid: o.paid,
    cripto: o.cripto ? criptoFila(o.cripto) : null,
    status: o.status,
    coupon: o.couponCode,
    delivery: o.delivery
      ? {
          method: o.delivery.methodName,
          kind: o.delivery.kind,
          province: prov.get(o.delivery.provinceId) ?? "",
          municipality: mun.get(o.delivery.municipalityId) ?? "",
          address: o.delivery.address,
          recipient: o.delivery.recipientName,
          phone: o.delivery.recipientPhone,
          status: o.delivery.status,
        }
      : null,
  }));
  return (
    <>
      <PageHeader title={tx("ped.title")} subtitle={tx("ped.subtitle")} />
      <Panel>
        <TablaPedidos filas={filas} puedeQuitar={u.role === "ADMIN"} consulta={q ?? ""} inicial={inicial} />
      </Panel>
    </>
  );
}

function criptoFila(c: Parameters<typeof estadoDe>[0]) {
  const e = estadoDe(c);
  if (!e) return null;
  return { red: REDES[e.red].estandar, token: e.token, direccion: e.direccion, importe: e.importe, recibido: e.recibido, estado: e.estado, explorador: e.explorador };
}
