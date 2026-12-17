import Link from "next/link";
import Icon from "@/components/brand/Icon";
import { prisma } from "@/lib/prisma";
import { can, type StaffSession } from "@/lib/auth";
import { admT } from "@/lib/admin/textos";

type Tarea = { href: string; n: number; titulo: string; nota: string; icono: string; tono: "warn" | "danger" | "info" | "ok" };

/**
 * «Para hoy»: lo que el personal tiene que atender, con un clic a la lista ya
 * filtrada. Solo cuenta (consultas pequeñas) y solo muestra lo que el rol puede
 * abrir. Las tareas en cero no se muestran: si no hay nada, lo dice.
 */
export default async function Pendientes({ u, lang }: { u: StaffSession; lang: string }) {
  const tx = admT(lang);
  const hace7 = new Date(Date.now() - 7 * 86400_000);
  const hace30 = new Date(Date.now() - 30 * 86400_000);
  const vacio = Promise.resolve(0);

  const [porCobrar, porPreparar, enCamino, inventario, resenas, avisos, suscriptores] = await Promise.all([
    can(u, "orders") ? prisma.order.count({ where: { status: "PENDING_PAYMENT" } }) : vacio,
    can(u, "orders") ? prisma.order.count({ where: { status: "PAID" } }) : vacio,
    can(u, "orders") ? prisma.order.count({ where: { status: "SHIPPED" } }) : vacio,
    can(u, "products") ? prisma.product.findMany({ where: { active: true }, select: { stock: true, lowStockAt: true } }) : Promise.resolve([]),
    can(u, "reviews") ? prisma.review.count({ where: { createdAt: { gte: hace7 } } }) : vacio,
    can(u, "products") ? prisma.stockAlert.count({ where: { notifiedAt: null } }) : vacio,
    can(u, "email") ? prisma.subscriber.count({ where: { createdAt: { gte: hace30 }, status: { in: ["ACTIVE", "PENDING"] } } }) : vacio,
  ]);
  const agotados = inventario.filter((p) => p.stock <= 0).length;
  const bajos = inventario.filter((p) => p.stock > 0 && p.stock <= p.lowStockAt).length;

  const tareas: Tarea[] = [
    { href: "/admin/pedidos?estado=PENDING_PAYMENT", n: porCobrar, titulo: tx("hoy.toCollect"), nota: tx("hoy.toCollectHint"), icono: "cash", tono: "warn" },
    { href: "/admin/pedidos?estado=PAID", n: porPreparar, titulo: tx("hoy.toPrepare"), nota: tx("hoy.toPrepareHint"), icono: "box", tono: "info" },
    { href: "/admin/pedidos?estado=SHIPPED", n: enCamino, titulo: tx("hoy.onTheWay"), nota: tx("hoy.onTheWayHint"), icono: "truck", tono: "info" },
    { href: "/admin/productos?existencias=out", n: agotados, titulo: tx("hoy.outOfStock"), nota: tx("hoy.outOfStockHint"), icono: "alert", tono: "danger" },
    { href: "/admin/productos?existencias=low", n: bajos, titulo: tx("hoy.lowStock"), nota: tx("hoy.lowStockHint"), icono: "gauge", tono: "warn" },
    { href: "/admin/avisos", n: avisos, titulo: tx("hoy.alerts"), nota: tx("hoy.alertsHint"), icono: "bell", tono: "info" },
    { href: "/admin/resenas", n: resenas, titulo: tx("hoy.reviews"), nota: tx("hoy.reviewsHint"), icono: "star", tono: "ok" },
    { href: "/admin/suscriptores", n: suscriptores, titulo: tx("hoy.subscribers"), nota: tx("hoy.subscribersHint"), icono: "users", tono: "ok" },
  ].filter((t) => t.n > 0) as Tarea[];

  const accesos = [
    can(u, "products") && { href: "/admin/productos/nuevo", icono: "plus", texto: tx("hoy.q.product") },
    can(u, "orders") && { href: "/admin/pedidos", icono: "box", texto: tx("hoy.q.orders") },
    can(u, "coupons") && { href: "/admin/cupones", icono: "tag", texto: tx("hoy.q.coupon") },
    can(u, "content") && { href: "/admin/contenido", icono: "image", texto: tx("hoy.q.content") },
    can(u, "email") && { href: "/admin/campanas", icono: "mail", texto: tx("hoy.q.campaign") },
    can(u, "logistics") && { href: "/admin/tiendas", icono: "pin", texto: tx("hoy.q.stores") },
  ].filter(Boolean) as { href: string; icono: string; texto: string }[];

  const hora = Number(new Date().toLocaleString("en-US", { timeZone: "America/Havana", hour: "numeric", hourCycle: "h23" }));
  const saludo = hora < 12 ? tx("hoy.morning") : hora < 19 ? tx("hoy.afternoon") : tx("hoy.evening");
  const nombre = u.name.split(/\s+/)[0];

  return (
    <section aria-labelledby="hoy-titulo" className="mb-6 space-y-4">
      <div>
        <h2 id="hoy-titulo" className="font-display text-lg font-extrabold text-navy">{saludo}, {nombre}</h2>
        <p className="adm-sub">{tareas.length ? tx("hoy.lead") : tx("hoy.allDone")}</p>
      </div>
      {!!tareas.length && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {tareas.map((t) => (
            <Link key={t.href} href={t.href} className="adm-todo" data-tone={t.tono}>
              <span className="adm-todo-ico"><Icon name={t.icono} size={19} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="adm-todo-n">{t.n}</span>
                  <span className="text-sm font-bold leading-tight text-navy">{t.titulo}</span>
                </span>
                <span className="mt-1 block text-xs leading-snug text-slate-500">{t.nota}</span>
              </span>
              <Icon name="chevronRight" size={15} className="text-slate-400" />
            </Link>
          ))}
        </div>
      )}
      {!!accesos.length && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{tx("hoy.quick")}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {accesos.map((a) => (
              <Link key={a.href} href={a.href} className="adm-quick">
                <Icon name={a.icono} size={18} />
                {a.texto}
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
