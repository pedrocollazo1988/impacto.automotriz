import type { ReactNode } from "react";
import { DiccionarioExtra } from "@/components/site/Preferences";
import { getLang } from "@/lib/i18n";
import { DICCIONARIO } from "@/lib/i18n-dict";

// Textos del panel (adm.*). El layout raíz no los manda para no cargar cada
// página de la tienda con ellos; aquí se añaden solo para /admin.
const soloPanel = (d: Record<string, string>) => Object.fromEntries(Object.entries(d).filter(([k]) => k.startsWith("adm.")));

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const lang = await getLang();
  const dict = soloPanel(lang === "es" ? DICCIONARIO.es : { ...DICCIONARIO.es, ...DICCIONARIO.en });
  return <DiccionarioExtra dict={dict}>{children}</DiccionarioExtra>;
}
