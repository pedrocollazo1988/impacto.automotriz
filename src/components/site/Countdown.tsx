"use client";

import { useEffect, useState } from "react";
import { usePreferences } from "@/components/site/Preferences";

/** Fin de la semana en curso (domingo 23:59:59, hora del visitante). */
function finDeSemana(ahora: Date) {
  const fin = new Date(ahora);
  const dias = (7 - fin.getDay()) % 7; // 0 = domingo
  fin.setDate(fin.getDate() + dias);
  fin.setHours(23, 59, 59, 999);
  return fin;
}

/**
 * Cuenta atrás de la oferta de la semana. Se pinta vacía en el servidor (con
 * el mismo alto) y se rellena al hidratar, para no desajustar el HTML.
 */
export default function Countdown() {
  const { t } = usePreferences();
  const [resto, setResto] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setResto(Math.max(0, finDeSemana(new Date()).getTime() - Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const s = resto === null ? null : Math.floor(resto / 1000);
  const partes: [string, number | null][] = [
    [t("home.days"), s === null ? null : Math.floor(s / 86400)],
    [t("home.hours"), s === null ? null : Math.floor((s % 86400) / 3600)],
    [t("home.mins"), s === null ? null : Math.floor((s % 3600) / 60)],
    [t("home.secs"), s === null ? null : s % 60],
  ];

  return (
    <div>
      <p className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide text-[color:var(--color-emphasis-ink)]">
        <svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
        {t("home.dealEnds")}
      </p>
      <div className="mt-2.5 flex gap-2" role="timer" aria-live="off">
        {partes.map(([etiqueta, valor]) => (
          <span key={etiqueta} className="grid h-14 w-14 place-items-center rounded-lg bg-[color:var(--color-emphasis)] text-[#061a3d]">
            <span className="text-center leading-none">
              <span className="block font-display text-lg font-extrabold tabular-nums">{valor === null ? "--" : String(valor).padStart(2, "0")}</span>
              <span className="mt-0.5 block text-[9px] font-bold uppercase">{etiqueta}</span>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
