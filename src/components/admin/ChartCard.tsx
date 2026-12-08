"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Chart, ChartConfiguration } from "chart.js";
import Icon from "@/components/brand/Icon";
import { aPng, cargarChart, fondoPlugin, temaDe, type Tema } from "./charts";
import { useAdmT } from "./useAdmT";

function useOscuro() {
  const [oscuro, setOscuro] = useState(false);
  useEffect(() => {
    const raiz = document.documentElement;
    const leer = () => setOscuro(raiz.classList.contains("dark"));
    leer();
    const obs = new MutationObserver(leer);
    obs.observe(raiz, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);
  return oscuro;
}

type Props = {
  title: string;
  hint?: string;
  build: (t: Tema) => ChartConfiguration;
  height?: number;
  /** Nombre del PNG al descargar. */
  fileName: string;
  empty?: boolean;
  emptyText?: string;
  extra?: ReactNode;
  className?: string;
};

export default function ChartCard({ title, hint, build, height = 260, fileName, empty, emptyText, extra, className = "" }: Props) {
  const { tx } = useAdmT();
  const lienzo = useRef<HTMLCanvasElement>(null);
  const chart = useRef<Chart | null>(null);
  const oscuro = useOscuro();

  useEffect(() => {
    if (empty) return;
    let vivo = true;
    cargarChart().then(({ Chart }) => {
      if (!vivo || !lienzo.current) return;
      chart.current?.destroy();
      const tema = temaDe(oscuro);
      const cfg = build(tema);
      chart.current = new Chart(lienzo.current, {
        ...cfg,
        options: { ...cfg.options, responsive: true, maintainAspectRatio: false },
        plugins: [...(cfg.plugins ?? []), fondoPlugin(tema.fondo)],
      });
    });
    return () => { vivo = false; chart.current?.destroy(); chart.current = null; };
  }, [build, oscuro, empty]);

  async function descargar() {
    const { dataUrl } = await aPng(build);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${fileName}.png`;
    a.click();
  }

  return (
    <section className={`adm-panel adm-panel-pad flex flex-col ${className}`}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold text-navy">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {extra}
          {!empty && (
            <button type="button" className="btn btn-quiet btn-xs" onClick={descargar} title={tx("v.png")} aria-label={`${tx("v.png")}: ${title}`}>
              <Icon name="download" size={14} />
            </button>
          )}
        </div>
      </div>
      {empty ? (
        <p className="grid flex-1 place-items-center py-10 text-sm text-slate-500">{emptyText}</p>
      ) : (
        <div className="relative" style={{ height }}>
          <canvas ref={lienzo} role="img" aria-label={title} />
        </div>
      )}
    </section>
  );
}
