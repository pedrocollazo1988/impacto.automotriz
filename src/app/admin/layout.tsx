import type { ReactNode } from "react";
import { DiccionarioExtra } from "@/components/site/Preferences";
import { getLang } from "@/lib/i18n";
import { diccionarioPanel } from "@/lib/i18n-cliente";

// Textos del panel (adm.* y los de pedidos, cuentas, etc. que el panel también
// enseña). El layout raíz no los manda para no cargar cada página de la tienda
// con ellos; aquí se añaden solo para /admin.
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const lang = await getLang();
  return <DiccionarioExtra dict={diccionarioPanel(lang)}>{children}</DiccionarioExtra>;
}
