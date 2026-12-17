"use client";
import { usePreferences } from "@/components/site/Preferences";
import { abrirAjustesCookies } from "@/lib/consentimiento";

/** Enlace del pie para cambiar la decisión sobre cookies en cualquier momento. */
export default function BotonCookies({ className = "" }: { className?: string }) {
  const { t } = usePreferences();
  return <button type="button" onClick={abrirAjustesCookies} className={className}>{t("cookies.footer")}</button>;
}
