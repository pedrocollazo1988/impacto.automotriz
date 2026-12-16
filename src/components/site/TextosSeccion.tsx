import type { ReactNode } from "react";
import { DiccionarioExtra } from "@/components/site/Preferences";
import { getLang } from "@/lib/i18n";
import { diccionarioSeccion } from "@/lib/i18n-cliente";

/** Añade a una sección los textos que solo se usan en ella (ver POR_SECCION). */
export default async function TextosSeccion({ seccion, children }: { seccion: string; children: ReactNode }) {
  const lang = await getLang();
  return <DiccionarioExtra dict={diccionarioSeccion(lang, seccion)}>{children}</DiccionarioExtra>;
}
