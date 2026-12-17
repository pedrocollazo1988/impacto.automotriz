"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/brand/Icon";
import { useAdmT } from "./useAdmT";

export type FormatoExport = "xlsx" | "pdf" | "docx";

const OPCIONES: { tipo: FormatoExport; icono: string; clave: "dt.excel" | "dt.pdf" | "dt.word"; nota: "dt.excelHint" | "dt.pdfHint" | "dt.wordHint" }[] = [
  { tipo: "pdf", icono: "filePdf", clave: "dt.pdf", nota: "dt.pdfHint" },
  { tipo: "xlsx", icono: "fileSheet", clave: "dt.excel", nota: "dt.excelHint" },
  { tipo: "docx", icono: "fileDoc", clave: "dt.word", nota: "dt.wordHint" },
];

/**
 * Botón «Exportar» con las tres salidas del panel: PDF para imprimir o enviar,
 * Excel para hacer cuentas y Word para editar el texto. El mismo menú en todos
 * los listados e informes, para que el personal lo encuentre siempre igual.
 */
export default function ExportMenu({ onExport, disabled, primary, label }: { onExport: (tipo: FormatoExport) => Promise<void> | void; disabled?: boolean; primary?: boolean; label?: string }) {
  const { tx } = useAdmT();
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  // El menú va en posición fija: así no lo recorta el panel que lo contiene
  // (los paneles redondeados ocultan lo que sobresale).
  const colocar = () => {
    const r = boton.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) });
  };

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    const fuera = () => setAbierto(false);
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", esc);
    window.addEventListener("resize", fuera);
    window.addEventListener("scroll", fuera, true);
    return () => {
      document.removeEventListener("mousedown", cerrar); document.removeEventListener("keydown", esc);
      window.removeEventListener("resize", fuera); window.removeEventListener("scroll", fuera, true);
    };
  }, [abierto]);

  async function elegir(tipo: FormatoExport) {
    setAbierto(false);
    setOcupado(true);
    try { await onExport(tipo); } finally { setOcupado(false); }
  }

  return (
    <div className="relative" ref={ref}>
      <button ref={boton} type="button" className={`btn ${primary ? "btn-primary" : "btn-ghost"} btn-sm`} onClick={() => { colocar(); setAbierto((v) => !v); }} disabled={ocupado || disabled} aria-haspopup="menu" aria-expanded={abierto}>
        <Icon name={ocupado ? "spinner" : "download"} size={14} className={ocupado ? "animate-spin" : ""} /> {ocupado ? tx("dt.exporting") : label ?? tx("dt.export")}
      </button>
      {abierto && pos && (
        <div role="menu" className="adm-menu fixed z-50 w-64" style={{ top: pos.top, right: pos.right }}>
          <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{tx("dt.exportAs")}</p>
          {OPCIONES.map((o) => (
            <button key={o.tipo} role="menuitem" type="button" className="adm-menu-item" onClick={() => elegir(o.tipo)}>
              <span className={`adm-file adm-file-${o.tipo}`}><Icon name={o.icono} size={16} /></span>
              <span className="flex min-w-0 flex-col text-left leading-tight">
                <span className="font-semibold">{tx(o.clave)}</span>
                <span className="text-xs text-slate-500">{tx(o.nota)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
