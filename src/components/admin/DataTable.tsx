"use client";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/brand/Icon";
import { useAdmT } from "./useAdmT";
import { normalizar } from "@/lib/admin-sort";
import type { ColumnaExport, HojaExport } from "@/lib/admin/exportar";

// Tabla dinámica del panel: buscador sin acentos, filtros, rango de fechas,
// orden por columna, paginación y exportación a Excel o PDF de lo filtrado.
// Todo ocurre en el navegador sobre las filas que manda la página: para el
// volumen de la tienda (cientos o pocos miles de filas) es lo más rápido.

export type Columna<T> = {
  key: string;
  label: string;
  /** Valor para ordenar, buscar y exportar. */
  value: (r: T) => string | number | boolean | Date | null | undefined;
  /** Cómo se pinta en pantalla (por defecto, el valor como texto). */
  render?: (r: T) => ReactNode;
  /** Texto exportado si difiere del valor (p. ej. «Sí»/«No»). */
  exportValue?: (r: T) => string | number | null;
  align?: "left" | "right" | "center";
  numeric?: boolean;
  /** Formato Excel para números: "0" (enteros) o "#,##0.00" (por defecto). */
  format?: string;
  sortable?: boolean;
  searchable?: boolean;
  exportable?: boolean;
  className?: string;
  /** No se pinta, pero se busca y se exporta (correo, teléfono, desglose…). */
  hidden?: boolean;
};

export type Filtro<T> = { key: string; label: string; get: (r: T) => string; options: { value: string; label: string }[] };

type Props<T> = {
  rows: T[];
  columns: Columna<T>[];
  rowKey: (r: T) => string | number;
  filters?: Filtro<T>[];
  /** Si se da, aparece «Desde / Hasta» y filtra por esa fecha. */
  dateOf?: (r: T) => Date | string | null;
  initialSort?: { key: string; dir: "asc" | "desc" };
  initialQuery?: string;
  pageSize?: number;
  exportName: string;
  /** Acciones por fila (no se exportan). */
  actions?: (r: T) => ReactNode;
  toolbar?: ReactNode;
  emptyTitle?: string;
  rowClassName?: (r: T) => string;
  caption?: string;
};

const TAMANOS = [10, 25, 50, 100];

function comoTexto(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "boolean") return v ? "1" : "0";
  return String(v);
}

function comparar(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return String(a).localeCompare(String(b), "es", { numeric: true, sensitivity: "base" });
}

function Flecha({ activa, arriba }: { activa: boolean; arriba: boolean }) {
  return (
    <svg viewBox="0 0 12 12" width="1em" height="1em" aria-hidden="true" className={`flex-none ${activa ? "text-navy" : "text-slate-300"}`}>
      <path d={arriba ? "M2.5 7.5 6 4l3.5 3.5" : "M2.5 4.5 6 8l3.5-3.5"} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function hojaDe<T>(nombre: string, columnas: Columna<T>[], filas: T[]): HojaExport {
  const cols = columnas.filter((c) => c.exportable !== false);
  return {
    nombre,
    columnas: cols.map<ColumnaExport>((c) => ({ titulo: c.label, numero: c.numeric, formato: c.format })),
    filas: filas.map((r) =>
      cols.map((c) => {
        if (c.exportValue) return c.exportValue(r);
        const v = c.value(r);
        if (v instanceof Date) return v.toISOString().slice(0, 16).replace("T", " ");
        if (typeof v === "boolean") return v ? "x" : "";
        return v ?? null;
      }),
    ),
  };
}

export default function DataTable<T>({
  rows, columns, rowKey, filters = [], dateOf, initialSort, initialQuery = "", pageSize = 25, exportName, actions, toolbar, emptyTitle, rowClassName, caption,
}: Props<T>) {
  const { tx, lang } = useAdmT();
  const [q, setQ] = useState(initialQuery);
  const qDiferida = useDeferredValue(q);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [orden, setOrden] = useState(initialSort ?? null);
  const [tam, setTam] = useState(pageSize);
  const [pagina, setPagina] = useState(1);
  const [menu, setMenu] = useState(false);
  const [exportando, setExportando] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const cerrar = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", cerrar);
    return () => document.removeEventListener("mousedown", cerrar);
  }, [menu]);

  // Índice de búsqueda: se normaliza una vez por fila, no en cada tecla.
  const indice = useMemo(
    () => rows.map((r) => normalizar(columns.filter((c) => c.searchable !== false).map((c) => comoTexto(c.value(r))).join(" "))),
    [rows, columns],
  );

  const filtradas = useMemo(() => {
    const nq = normalizar(qDiferida);
    const palabras = nq.split(/\s+/).filter(Boolean);
    const d = desde ? new Date(`${desde}T00:00:00`) : null;
    const h = hasta ? new Date(`${hasta}T23:59:59.999`) : null;
    const res: T[] = [];
    rows.forEach((r, i) => {
      if (palabras.length && !palabras.every((p) => indice[i].includes(p))) return;
      for (const f of filters) {
        const v = valores[f.key];
        if (v && f.get(r) !== v) return;
      }
      if (dateOf && (d || h)) {
        const raw = dateOf(r);
        const f = raw ? new Date(raw) : null;
        if (!f) return;
        if (d && f < d) return;
        if (h && f > h) return;
      }
      res.push(r);
    });
    if (orden) {
      const col = columns.find((c) => c.key === orden.key);
      if (col) {
        const s = orden.dir === "asc" ? 1 : -1;
        const conValor = res.map((r) => ({ r, v: col.value(r) }));
        conValor.sort((a, b) => {
          // Los vacíos van siempre al final, en los dos sentidos.
          if (a.v == null && b.v != null) return 1;
          if (b.v == null && a.v != null) return -1;
          return s * comparar(a.v, b.v);
        });
        return conValor.map((x) => x.r);
      }
    }
    return res;
  }, [rows, indice, qDiferida, valores, desde, hasta, orden, columns, filters, dateOf]);

  const paginas = Math.max(1, Math.ceil(filtradas.length / tam));
  useEffect(() => { setPagina(1); }, [qDiferida, valores, desde, hasta, tam]);
  const actual = Math.min(pagina, paginas);
  const visibles = filtradas.slice((actual - 1) * tam, actual * tam);
  const hayFiltros = !!(q || desde || hasta || Object.values(valores).some(Boolean));

  const alOrdenar = (key: string) =>
    setOrden((o) => (o?.key === key ? { key, dir: o.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));

  async function exportar(tipo: "xlsx" | "pdf") {
    setMenu(false);
    setExportando(true);
    try {
      const m = await import("@/lib/admin/exportar");
      const hoja = hojaDe(exportName, columns, filtradas);
      if (tipo === "xlsx") await m.exportarExcel(exportName, [hoja]);
      else {
        const fecha = new Date().toLocaleString(lang === "en" ? "en-US" : "es-ES", { dateStyle: "medium", timeStyle: "short" });
        const resumen = [hayFiltros ? `${filtradas.length} / ${rows.length}` : `${rows.length}`, tx("dt.generated", { date: fecha })].join(" · ");
        await m.exportarPdf(exportName, resumen, [{ tipo: "tabla", hoja }]);
      }
    } finally {
      setExportando(false);
    }
  }

  const enVista = useMemo(() => columns.filter((c) => !c.hidden), [columns]);
  const alinear = (c: Columna<T>) => (c.align ?? (c.numeric ? "right" : "left"));

  return (
    <div>
      <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 p-3">
        <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tx("dt.search")} aria-label={tx("dt.searchLabel")} className="input input-sm w-full pl-9" />
        </div>
        {filters.map((f) => (
          <label key={f.key} className="flex flex-col gap-0.5">
            <span className="text-[11px] font-semibold text-slate-500">{f.label}</span>
            <select className="input input-sm min-w-[8rem] max-w-[13rem]" value={valores[f.key] ?? ""} onChange={(e) => setValores((v) => ({ ...v, [f.key]: e.target.value }))}>
              <option value="">{tx("dt.all")}</option>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        ))}
        {dateOf && (
          <>
            <label className="flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold text-slate-500">{tx("dt.from")}</span>
              <input type="date" className="input input-sm" value={desde} onChange={(e) => setDesde(e.target.value)} />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className="text-[11px] font-semibold text-slate-500">{tx("dt.to")}</span>
              <input type="date" className="input input-sm" value={hasta} onChange={(e) => setHasta(e.target.value)} />
            </label>
          </>
        )}
        {hayFiltros && (
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => { setQ(""); setValores({}); setDesde(""); setHasta(""); }}>
            <Icon name="close" size={13} /> {tx("dt.clear")}
          </button>
        )}
        <div className="ml-auto flex items-center gap-2">
          {toolbar}
          <div className="relative" ref={menuRef}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMenu((v) => !v)} disabled={exportando || !filtradas.length} aria-haspopup="menu" aria-expanded={menu}>
              <Icon name={exportando ? "spinner" : "download"} size={14} className={exportando ? "animate-spin" : ""} /> {exportando ? tx("dt.exporting") : tx("dt.export")}
            </button>
            {menu && (
              <div role="menu" className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                <button role="menuitem" type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => exportar("xlsx")}>
                  <Icon name="grid" size={14} /> {tx("dt.excel")}
                </button>
                <button role="menuitem" type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => exportar("pdf")}>
                  <Icon name="download" size={14} /> {tx("dt.pdf")}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {!visibles.length ? (
        <div className="adm-empty">
          <Icon name="search" size={30} />
          <p className="font-semibold text-navy">{emptyTitle ?? tx("dt.noRows")}</p>
          <p className="text-sm">{tx("dt.noRowsHint")}</p>
        </div>
      ) : (
        <div className="adm-scroll">
          <table className="adm-table">
            {caption && <caption className="sr-only">{caption}</caption>}
            <thead>
              <tr>
                {enVista.map((c) => {
                  const activa = orden?.key === c.key;
                  const al = alinear(c);
                  return (
                    <th key={c.key} aria-sort={activa ? (orden!.dir === "asc" ? "ascending" : "descending") : undefined} className={`whitespace-nowrap ${al === "right" ? "text-right" : al === "center" ? "text-center" : ""}`}>
                      {c.sortable === false ? c.label : (
                        <button type="button" onClick={() => alOrdenar(c.key)} className={`inline-flex items-center gap-1 hover:text-navy ${al === "right" ? "flex-row-reverse" : ""}`}>
                          {c.label}
                          <Flecha activa={activa} arriba={!activa || orden!.dir === "asc"} />
                        </button>
                      )}
                    </th>
                  );
                })}
                {actions && <th className="text-right"><span className="sr-only">—</span></th>}
              </tr>
            </thead>
            <tbody>
              {visibles.map((r) => (
                <tr key={rowKey(r)} className={rowClassName?.(r)}>
                  {enVista.map((c) => {
                    const al = alinear(c);
                    return (
                      <td key={c.key} className={`${al === "right" ? "text-right tabular-nums" : al === "center" ? "text-center" : ""} ${c.className ?? ""}`}>
                        {c.render ? c.render(r) : comoCelda(c.value(r))}
                      </td>
                    );
                  })}
                  {actions && <td className="whitespace-nowrap text-right">{actions(r)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-2.5 text-xs text-slate-500">
        <span role="status" aria-live="polite">
          {filtradas.length
            ? tx("dt.showing", { from: (actual - 1) * tam + 1, to: Math.min(actual * tam, filtradas.length), total: filtradas.length })
            : "0"}
          {filtradas.length !== rows.length && ` ${tx("dt.filtered", { n: rows.length })}`}
        </span>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1">
            {tx("dt.rows")}
            <select className="input input-sm w-auto py-1" value={tam} onChange={(e) => setTam(Number(e.target.value))}>
              {TAMANOS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <nav className="flex items-center gap-1" aria-label={tx("dt.page", { p: actual, n: paginas })}>
            <button type="button" className="btn btn-quiet btn-xs" onClick={() => setPagina(1)} disabled={actual === 1} aria-label={tx("dt.first")}>«</button>
            <button type="button" className="btn btn-quiet btn-xs" onClick={() => setPagina(actual - 1)} disabled={actual === 1} aria-label={tx("dt.prev")}><Icon name="chevronLeft" size={13} /></button>
            <span className="px-1 tabular-nums">{tx("dt.page", { p: actual, n: paginas })}</span>
            <button type="button" className="btn btn-quiet btn-xs" onClick={() => setPagina(actual + 1)} disabled={actual === paginas} aria-label={tx("dt.next")}><Icon name="chevronRight" size={13} /></button>
            <button type="button" className="btn btn-quiet btn-xs" onClick={() => setPagina(paginas)} disabled={actual === paginas} aria-label={tx("dt.last")}>»</button>
          </nav>
        </div>
      </div>
    </div>
  );
}

function comoCelda(v: unknown): ReactNode {
  if (v == null || v === "") return <span className="text-slate-400">—</span>;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "boolean") return v ? "✓" : "—";
  if (typeof v === "number") return Number.isInteger(v) ? v : v.toFixed(2);
  return String(v);
}

/** Formatea USD con dos decimales y separador local. */
export const usd = (n: number) => n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Fecha y hora cortas en hora de Cuba. */
export const fechaHora = (d: Date | string) =>
  new Date(d).toLocaleString("es-ES", { timeZone: "America/Havana", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
