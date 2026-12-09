import { prisma } from "@/lib/prisma";
import { getCustomer } from "@/lib/customer-auth";
import { telefonoLegible } from "@/lib/phone";
import AuthForm from "@/components/AuthForm";
import GarageManager from "@/components/GarageManager";
import DireccionesCuenta from "@/components/cuenta/DireccionesCuenta";
import PedidosCuenta from "@/components/cuenta/PedidosCuenta";
import { ordenarDirecciones } from "@/lib/direcciones";
import { getT } from "@/lib/i18n";
import { googleConfigurado } from "@/lib/google";
import PerfilCuenta from "@/components/cuenta/PerfilCuenta";
import Avatar from "@/components/cuenta/Avatar";
import ProductCard from "@/components/ProductCard";
import VerifyBanner from "@/components/VerifyBanner";
import Icon from "@/components/brand/Icon";
import LogoutButton from "./LogoutButton";
import { numeroPedido } from "@/lib/numeracion";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("cuenta.miCuenta"), robots: { index: false } };
}


export default async function Cuenta({ searchParams }: { searchParams: Promise<{ verificado?: string; error?: string; next?: string }> }) {
  const sp = await searchParams;
  // Tras entrar se vuelve a donde el cliente iba (el checkout, normalmente).
  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  const { t } = await getT();
  const me = await getCustomer();
  // Pedro (dic 2026): entrar antes de pagar va en ventana, no en esta página.
  // Los enlaces antiguos a /cuenta?next=/checkout abren la ventana sobre el carrito.
  if (!me && next && !sp.error) redirect(`${next === "/checkout" ? "/carrito" : "/"}?entrar=${encodeURIComponent(next)}`);
  if (!me) return (
    <div className="container-x py-12">
      {sp.error && (
        <p className="mx-auto mb-4 max-w-md rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {t("cuenta.errorGoogle")}
        </p>
      )}
      <div className="grid items-start gap-8 lg:grid-cols-2">
        <div>
          <span className="eyebrow">{t("cuenta.eyebrow")}</span>
          <h1 className="mt-2 h-sec">{t("cuenta.bienvenido")}</h1>
          <p className="mt-3 text-slate-500">{t("cuenta.intro")}</p>
          <ul className="mt-6 space-y-3 text-sm text-slate-600">
            {["cuenta.ventaja1", "cuenta.ventaja2", "cuenta.ventaja3", "cuenta.ventaja4"].map((clave) => (
              <li key={clave} className="flex items-center gap-2"><Icon name="check" size={16} className="text-[color:var(--color-ok)]" /> {t(clave)}</li>
            ))}
          </ul>
        </div>
        <AuthForm google={googleConfigurado()} next={next} />
      </div>
    </div>
  );
  const [orders, garage, wish, credencial, direcciones] = await Promise.all([
    prisma.order.findMany({ where: { customerId: me.id }, orderBy: { id: "desc" }, take: 20 }),
    prisma.garageVehicle.findMany({ where: { customerId: me.id } }),
    prisma.wishlistItem.findMany({ where: { customerId: me.id }, include: { product: { include: { category: { select: { slug: true } } } } } }),
    prisma.customer.findUnique({ where: { id: me.id }, select: { passwordHash: true } }),
    prisma.address.findMany({ where: { customerId: me.id } }).then(ordenarDirecciones),
  ]);
  return (
    <div className="container-x py-8">
      <div className="card relative overflow-hidden p-6">
        <div aria-hidden className="absolute inset-0 blueprint-dark" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar url={me.avatarUrl} name={me.name} />
            <div>
              <h1 className="h-sec">{t("cuenta.hola")}, {me.name.split(" ")[0]}</h1>
              <p className="text-sm text-slate-500">{me.email ?? (me.phoneE164 ? telefonoLegible(me.phoneE164) : "")}</p>
            </div>
          </div>
          <LogoutButton />
        </div>
      </div>
      <div className="mt-4 space-y-3">
        {sp.verificado === "1" && <p className="rounded-xl bg-green-50 p-3 text-sm text-green-700">{t("cuenta.correoConfirmado")}</p>}
        {sp.verificado === "0" && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{t("cuenta.enlaceInvalido")}</p>}
        {me.email && !me.emailVerified && <VerifyBanner />}
      </div>

      <PerfilCuenta
        email={me.email}
        emailVerified={me.emailVerified}
        phone={me.phoneE164}
        phoneVerified={!!me.phoneVerifiedAt}
        tieneClave={!!credencial?.passwordHash}
      />

      <section id="pedidos" className="mt-8 scroll-mt-28">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy"><Icon name="box" size={18} /> {t("cuenta.pedidos")}</h2>
        <PedidosCuenta pedidos={orders.map((o) => ({ id: o.id, number: numeroPedido(o), status: o.status, createdAt: o.createdAt.toISOString(), totalUsd: Number(o.totalUsd) }))} />
      </section>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy"><Icon name="car" size={18} /> {t("cuenta.garaje")}</h2>
        <div className="mt-4"><GarageManager vehicles={garage} /></div>
      </section>

      <section id="direcciones" className="mt-8 scroll-mt-28">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy"><Icon name="pin" size={18} /> {t("cuenta.direcciones")}</h2>
        <div className="mt-4"><DireccionesCuenta iniciales={direcciones} /></div>
      </section>

      <section id="deseos" className="mt-8 scroll-mt-28">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy"><Icon name="heart" size={18} /> {t("cuenta.deseos")}</h2>
        {wish.length ? <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">{wish.map((w) => <ProductCard key={w.id} p={w.product} />)}</div>
          : <p className="mt-3 text-sm text-slate-500">{t("cuenta.deseosVacio")}</p>}
      </section>
    </div>
  );
}
