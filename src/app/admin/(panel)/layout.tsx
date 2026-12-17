import { redirect } from "next/navigation";
import { can, getSessionUser, type Perm } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { admT, type ClaveAdmin } from "@/lib/admin/textos";
import AdminShell, { type NavGroup } from "@/components/admin/AdminShell";

// El panel depende de la sesión en todas sus rutas. Sin esto, las páginas que
// solo son cliente (Pagos, Cupones…) se prerenderizan sin cookie y Next guarda
// el redirect a /admin/login en el HTML estático, dejando el panel inaccesible.
export const dynamic = "force-dynamic";

// Menú agrupado por tareas: primero vender, luego el catálogo, la comunicación,
// la web y, al final, la configuración. Cada enlace: ruta, texto, permiso, icono.
type Enlace = [string, { adm: ClaveAdmin } | { dic: string }, Perm, string];
const GRUPOS: [ClaveAdmin, Enlace[]][] = [
  ["nav.g.sales", [
    ["/admin", { adm: "nav.dashboard" }, "reports", "home"],
    ["/admin/pedidos", { adm: "nav.orders" }, "orders", "box"],
    ["/admin/clientes", { adm: "nav.customers" }, "orders", "user"],
    ["/admin/cupones", { dic: "adm.shell.coupons" }, "coupons", "tag"],
  ]],
  ["nav.g.catalog", [
    ["/admin/productos", { dic: "adm.shell.products" }, "products", "cube"],
    ["/admin/categorias", { dic: "adm.shell.categories" }, "products", "grid"],
    ["/admin/marcas", { adm: "nav.brands" }, "products", "spark"],
    ["/admin/despiece", { dic: "adm.shell.parts" }, "products", "layers"],
    ["/admin/resenas", { dic: "adm.shell.reviews" }, "reviews", "star"],
    ["/admin/avisos", { adm: "nav.alerts" }, "products", "bell"],
  ]],
  ["nav.g.marketing", [
    ["/admin/campanas", { dic: "adm.shell.email" }, "email", "mail"],
    ["/admin/suscriptores", { adm: "nav.subscribers" }, "email", "users"],
    ["/admin/sms", { dic: "adm.shell.sms" }, "email", "mobile"],
  ]],
  ["nav.g.web", [
    ["/admin/contenido", { dic: "adm.shell.content" }, "content", "image"],
    ["/admin/ajustes", { adm: "nav.storeSettings" }, "content", "edit"],
  ]],
  ["nav.g.settings", [
    ["/admin/pagos", { dic: "adm.shell.payments" }, "payments", "card"],
    ["/admin/tiendas", { adm: "nav.stores" }, "logistics", "pin"],
    ["/admin/envios", { dic: "adm.shell.logistics" }, "logistics", "truck"],
    ["/admin/equipo", { dic: "adm.shell.team" }, "team", "user"],
    ["/admin/auditoria", { dic: "adm.shell.activity" }, "team", "clock"],
  ]],
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const u = await getSessionUser();
  if (!u) redirect("/admin/login");
  const { t, lang } = await getT();
  const tx = admT(lang);
  const grupos: NavGroup[] = GRUPOS.map(([titulo, enlaces]) => ({
    label: tx(titulo),
    links: enlaces
      .filter(([, , p]) => can(u, p))
      .map(([href, texto, , icon]) => ({ href, label: "adm" in texto ? tx(texto.adm) : t(texto.dic), icon, exact: href === "/admin" })),
  })).filter((g) => g.links.length);
  return <AdminShell groups={grupos} userName={u.name} role={u.role}>{children}</AdminShell>;
}
