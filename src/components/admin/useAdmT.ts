"use client";
import { useMemo } from "react";
import { usePreferences } from "@/components/site/Preferences";
import { admT } from "@/lib/admin/textos";

/** Traductor de los textos propios del panel, con el idioma elegido arriba. */
export function useAdmT() {
  const { lang } = usePreferences();
  return useMemo(() => ({ tx: admT(lang), lang }), [lang]);
}
