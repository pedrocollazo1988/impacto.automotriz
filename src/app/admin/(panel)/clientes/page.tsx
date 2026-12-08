import { prisma } from "@/lib/prisma";
import { requirePage } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { admT } from "@/lib/admin/textos";
import { PageHeader, Panel } from "@/components/admin/ui";
import TablaClientes, { type FilaCliente } from "./TablaClientes";
export const dynamic = "force-dynamic";

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePage("orders");
  const { lang } = await getT();
  const tx = admT(lang);
  const { q } = await searchParams;
  // Relaciones del cliente: pedidos (gasto y último), direcciones (provincia
  // habitual), reseñas y vehículos del garaje.
  const [clientes, gasto] = await Promise.all([
    prisma.customer.findMany({
      orderBy: { createdAt: "desc" },
      take: 5000,
      select: {
        id: true, name: true, email: true, phone: true, phoneE164: true, emailVerified: true, phoneVerifiedAt: true, googleId: true, createdAt: true,
        addresses: { where: { isDefault: true }, select: { provinceName: true }, take: 1 },
        _count: { select: { orders: true, reviews: true, garage: true } },
      },
    }),
    prisma.order.groupBy({
      by: ["customerId"],
      where: { customerId: { not: null }, paid: true, status: { not: "CANCELED" } },
      _sum: { totalUsd: true },
    }),
    // El último pedido se calcula aparte para no traer todos los pedidos.
  ]);
  const ultimos = await prisma.order.groupBy({ by: ["customerId"], where: { customerId: { not: null } }, _max: { createdAt: true } });
  const gastado = new Map(gasto.map((g) => [g.customerId, Number(g._sum.totalUsd ?? 0)]));
  const ultimo = new Map(ultimos.map((g) => [g.customerId, g._max.createdAt?.toISOString() ?? null]));
  const filas: FilaCliente[] = clientes.map((c) => ({
    id: c.id,
    name: c.name,
    email: c.email ?? "",
    phone: c.phoneE164 ?? c.phone ?? "",
    verified: c.emailVerified || !!c.phoneVerifiedAt,
    google: !!c.googleId,
    orders: c._count.orders,
    reviews: c._count.reviews,
    garage: c._count.garage,
    spent: gastado.get(c.id) ?? 0,
    last: ultimo.get(c.id) ?? null,
    since: c.createdAt.toISOString(),
    province: c.addresses[0]?.provinceName ?? "",
  }));
  return (
    <>
      <PageHeader title={tx("cli.title")} subtitle={tx("cli.subtitle")} />
      <Panel>
        <TablaClientes filas={filas} consulta={q ?? ""} />
      </Panel>
    </>
  );
}
