import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DiccionarioExtra } from "@/components/site/Preferences";
import { getLang } from "@/lib/i18n";
import { diccionarioPanel } from "@/lib/i18n-cliente";

// El panel nunca debe salir en buscadores (robots.txt ya lo excluye; esto
// también lo dice en cada página por si alguien enlaza una URL del panel).
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Textos del panel (adm.* y los de pedidos, cuentas, etc. que el panel también
// enseña). El layout raíz no los manda para no cargar cada página de la tienda
// con ellos; aquí se añaden solo para /admin.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const lang = await getLang();
  return <DiccionarioExtra dict={diccionarioPanel(lang)}>{children}</DiccionarioExtra>;
}
