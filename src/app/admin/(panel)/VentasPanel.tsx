"use client";
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import type { ChartConfiguration } from "chart.js";
import Icon from "@/components/brand/Icon";
import { Badge } from "@/components/admin/ui";
import ChartCard from "@/components/admin/ChartCard";
import { fechaHora, usd } from "@/components/admin/DataTable";
import { useAdmT } from "@/components/admin/useAdmT";
import { usePreferences } from "@/components/site/Preferences";
import type { Tema } from "@/components/admin/charts";
import type { Grupo, Kpis, Resumen } from "@/lib/admin/ventas";
import { variacion } from "@/lib/admin/ventas";
import { TONO_ESTADO } from "./pedidos/TablaPedidos";

type Reciente = { id: string; number: number; createdAt: string; customerName: string; totalUsd: number; status: string; paid: boolean; payment: string };
type Detalle = { number: number; createdAt: string; customerName: string; status: string; paid: boolean; totalUsd: number; discountUsd: number; shippingUsd: number; payment: string; delivery: string; province: string; units: number };
type Props = { periodo: { clave: string; desde: string; hasta: string }; resumen: Resumen; previo: Kpis | null; recientes: Reciente[]; detalle: Detalle[] };

const PERIODOS = ["7", "30", "90", "365", "ytd"] as const;
/** 25000 → «25 mil $»: los ejes no necesitan decimales ni ceros. */
const compacto = (n: number) => `${new Intl.NumberFormat("es-ES", { notation: "compact", maximumFractionDigits: 1 }).format(n)} $`;
const pct = (n: number) => `${(n * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`;

/** Junta las categorías pequeñas en «Otros» para no pasar de `max` colores. */
function plegar(grupos: Grupo[], max: number, otros: string, por: "usd" | "count"): Grupo[] {
  if (grupos.length <= max) return grupos;
  const cabeza = grupos.slice(0, max - 1);
  const cola = grupos.slice(max - 1);
  return [...cabeza, { label: otros, usd: cola.reduce((s, g) => s + g.usd, 0), count: cola.reduce((s, g) => s + g.count, 0) }].sort((a, b) => (b[por] - a[por]));
}

function ejes(t: Tema, horizontal = false, moneda = false) {
  const valor = { beginAtZero: true, grid: { color: t.rejilla }, border: { display: false }, ticks: { color: t.suave, precision: moneda ? undefined : 0, callback: moneda ? (v: string | number) => compacto(Number(v)) : undefined } };
  const cat = { grid: { display: false }, border: { color: t.rejilla }, ticks: { color: t.suave, autoSkip: true, maxRotation: 0 } };
  return horizontal ? { x: valor, y: { ...cat, ticks: { ...cat.ticks, autoSkip: false } } } : { x: cat, y: valor };
}

const tooltip = (t: Tema) => ({ backgroundColor: t.oscuro ? "#0b1220" : "#0b2a5b", titleColor: "#fff", bodyColor: "#e2e8f0", padding: 10, cornerRadius: 8, displayColors: true, boxPadding: 4 });

export default function VentasPanel({ periodo, resumen, previo, recientes, detalle }: Props) {
  const { tx, lang } = useAdmT();
  const { t } = usePreferences();
  const [metrica, setMetrica] = useState<"revenue" | "orders">("revenue");
  const [exportando, setExportando] = useState(false);
  const [menu, setMenu] = useState(false);
  const k = resumen.kpis;
  const estado = useCallback((s: string) => t(`ord.st.${s}`), [t]);
  const vacio = k.orders === 0;
  const loc = lang === "en" ? "en-US" : "es-ES";
  const rango = `${new Date(`${periodo.desde}T12:00:00`).toLocaleDateString(loc, { dateStyle: "medium" })} – ${new Date(`${periodo.hasta}T12:00:00`).toLocaleDateString(loc, { dateStyle: "medium" })}`;

  // ───── Definición de gráficas (la misma sirve para pantalla y exportación) ─────
  const gTendencia = useCallback((tm: Tema): ChartConfiguration => {
    const ingresos = metrica === "revenue";
    return {
      type: ingresos ? "bar" : "line",
      data: {
        labels: resumen.serie.map((p) => p.label),
        datasets: [{
          label: ingresos ? tx("v.c.revenue") : tx("v.c.ordersLine"),
          data: resumen.serie.map((p) => (ingresos ? p.revenue : p.orders)),
          backgroundColor: ingresos ? tm.series[0] : `${tm.series[0]}22`,
          borderColor: tm.series[0],
          borderWidth: ingresos ? 0 : 2,
          borderRadius: 4,
          maxBarThickness: 28,
          fill: !ingresos,
          tension: 0.25,
          pointRadius: resumen.serie.length > 40 ? 0 : 3,
          pointHoverRadius: 5,
        }],
      },
      options: {
        interaction: { mode: "index", intersect: false },
        plugins: { legend: { display: false }, tooltip: { ...tooltip(tm), callbacks: { label: (c) => ` ${c.dataset.label}: ${ingresos ? usd(Number(c.raw)) : c.raw}` } } },
        scales: ejes(tm, false, ingresos),
      },
    } as ChartConfiguration;
  }, [metrica, resumen.serie, tx]);

  const gEstados = useCallback((tm: Tema): ChartConfiguration => ({
    type: "bar",
    data: {
      labels: resumen.porEstado.map((e) => estado(e.status)),
      datasets: [{
        label: tx("v.t.orders"),
        data: resumen.porEstado.map((e) => e.count),
        backgroundColor: resumen.porEstado.map((e) => (e.status === "CANCELED" ? tm.neutro : e.status === "PENDING_PAYMENT" ? tm.series[1] : tm.series[0])),
        borderRadius: 4,
        maxBarThickness: 22,
      }],
    },
    options: {
      indexAxis: "y",
      plugins: { legend: { display: false }, tooltip: { ...tooltip(tm), callbacks: { label: (c) => ` ${c.raw} · ${usd(resumen.porEstado[c.dataIndex].usd)} USD` } } },
      scales: ejes(tm, true),
    },
  } as ChartConfiguration), [resumen.porEstado, estado, tx]);

  const dona = useCallback((grupos: Grupo[], por: "usd" | "count") => (tm: Tema): ChartConfiguration => {
    const gs = plegar(grupos, 6, tx("v.other"), por);
    const total = gs.reduce((s, g) => s + g[por], 0) || 1;
    return {
      type: "doughnut",
      data: {
        labels: gs.map((g) => g.label),
        datasets: [{ data: gs.map((g) => g[por]), backgroundColor: tm.series.slice(0, gs.length), borderColor: tm.fondo, borderWidth: 2, hoverOffset: 6 }],
      },
      options: {
        cutout: "62%",
        plugins: {
          legend: {
            position: "right",
            labels: {
              color: tm.texto, boxWidth: 12, boxHeight: 12, padding: 12, usePointStyle: true, pointStyle: "rectRounded",
              generateLabels: (chart) => gs.map((g, i) => ({
                text: `${g.label.length > 24 ? `${g.label.slice(0, 23)}…` : g.label}  ${por === "usd" ? usd(g.usd) : g.count} (${Math.round((g[por] / total) * 100)} %)`,
                fillStyle: tm.series[i], strokeStyle: tm.series[i], fontColor: tm.texto, index: i, hidden: !chart.getDataVisibility(i), lineWidth: 0,
              })),
            },
          },
          tooltip: { ...tooltip(tm), callbacks: { label: (c) => ` ${c.label}: ${por === "usd" ? `${usd(Number(c.raw))} USD` : c.raw}` } },
        },
      },
    } as ChartConfiguration;
  }, [tx]);

  const barrasH = useCallback((grupos: { label: string; valor: number }[], moneda: boolean, color = 0) => (tm: Tema): ChartConfiguration => ({
    type: "bar",
    data: {
      labels: grupos.map((g) => (g.label.length > 34 ? `${g.label.slice(0, 33)}…` : g.label)),
      datasets: [{ label: moneda ? tx("v.t.revenue") : tx("v.t.units"), data: grupos.map((g) => g.valor), backgroundColor: tm.series[color], borderRadius: 4, maxBarThickness: 20 }],
    },
    options: {
      indexAxis: "y",
      plugins: { legend: { display: false }, tooltip: { ...tooltip(tm), callbacks: { title: (c) => grupos[c[0].dataIndex]?.label ?? "", label: (c) => ` ${moneda ? `${usd(Number(c.raw))} USD` : c.raw}` } } },
      scales: ejes(tm, true, moneda),
    },
  } as ChartConfiguration), [tx]);

  const gPago = useMemo(() => dona(resumen.porPago, "usd"), [dona, resumen.porPago]);
  const gEntrega = useMemo(() => dona(resumen.porEntrega, "count"), [dona, resumen.porEntrega]);
  const gProvincia = useMemo(() => barrasH(resumen.porProvincia.slice(0, 10).map((g) => ({ label: g.label, valor: g.usd })), true), [barrasH, resumen.porProvincia]);
  const gCategoria = useMemo(() => barrasH(plegar(resumen.porCategoria, 8, tx("v.other"), "usd").map((g) => ({ label: g.label, valor: g.usd })), true, 2), [barrasH, resumen.porCategoria, tx]);
  const gProductos = useMemo(() => barrasH(resumen.productos.slice(0, 10).map((p) => ({ label: p.name, valor: p.units })), false, 0), [barrasH, resumen.productos]);
  const gSemana = useCallback((tm: Tema): ChartConfiguration => {
    const orden = [1, 2, 3, 4, 5, 6, 0];
    return {
      type: "bar",
      data: { labels: orden.map((d) => tx(`v.wd.${d}` as "v.wd.0")), datasets: [{ label: tx("v.t.orders"), data: orden.map((d) => resumen.porDiaSemana[d]), backgroundColor: tm.series[0], borderRadius: 4, maxBarThickness: 32 }] },
      options: { plugins: { legend: { display: false }, tooltip: tooltip(tm) }, scales: ejes(tm) },
    } as ChartConfiguration;
  }, [resumen.porDiaSemana, tx]);

  // ───── Cifras ─────
  const cifras: { clave: string; label: string; valor: string; hint: string; delta: number | null; malo?: boolean; tono?: "warn" }[] = [
    { clave: "revenue", label: tx("v.k.revenue"), valor: `${usd(k.revenue)} USD`, hint: tx("v.k.revenueHint"), delta: previo ? variacion(k.revenue, previo.revenue) : null },
    { clave: "orders", label: tx("v.k.orders"), valor: String(k.orders), hint: tx("v.k.ordersHint"), delta: previo ? variacion(k.orders, previo.orders) : null },
    { clave: "ticket", label: tx("v.k.ticket"), valor: `${usd(k.ticket)} USD`, hint: tx("v.k.ticketHint"), delta: previo ? variacion(k.ticket, previo.ticket) : null },
    { clave: "pending", label: tx("v.k.pending"), valor: `${usd(k.pendingUsd)} USD`, hint: tx("v.k.pendingHint", { n: k.pendingCount }), delta: null, tono: k.pendingCount ? "warn" : undefined },
  ];
  const secundarias = [
    { label: tx("v.k.units"), valor: String(k.units), hint: tx("v.k.unitsHint"), delta: previo ? variacion(k.units, previo.units) : null },
    { label: tx("v.k.conversion"), valor: pct(k.conversion), hint: tx("v.k.conversionHint"), delta: previo ? variacion(k.conversion, previo.conversion) : null },
    { label: tx("v.k.cancel"), valor: pct(k.cancelRate), hint: tx("v.k.cancelHint", { n: k.canceled }), delta: previo ? variacion(k.cancelRate, previo.cancelRate) : null, malo: true },
    { label: tx("v.k.discount"), valor: `${usd(k.discount)} USD`, hint: tx("v.k.discountHint"), delta: null },
  ];

  // ───── Exportar informe completo ─────
  async function exportar(tipo: "xlsx" | "pdf") {
    setMenu(false);
    setExportando(true);
    try {
      const [{ exportarExcel, exportarPdf }, { aPng }] = await Promise.all([import("@/lib/admin/exportar"), import("@/components/admin/charts")]);
      const graficas: [string, (tm: Tema) => ChartConfiguration][] = [
        [tx("v.c.trend"), gTendencia],
        [tx("v.c.funnel"), gEstados],
        [tx("v.c.payment"), gPago],
        [tx("v.c.delivery"), gEntrega],
        [tx("v.c.province"), gProvincia],
        [tx("v.c.category"), gCategoria],
        [tx("v.c.top"), gProductos],
        [tx("v.c.weekday"), gSemana],
      ];
      const imagenes = vacio ? [] : await Promise.all(graficas.map(async ([titulo, g], i) => ({ titulo, ...(await aPng(g, i === 0 ? 1400 : 900, i === 0 ? 480 : 520)) })));
      const n = (s: string) => s;
      const hojas = [
        { nombre: tx("v.sheet.summary"), columnas: [{ titulo: tx("v.t.label") }, { titulo: tx("v.t.value") }], filas: [...cifras, ...secundarias].map((c) => [c.label, c.valor]) },
        { nombre: tx("v.sheet.daily"), columnas: [{ titulo: tx("v.t.date") }, { titulo: tx("v.t.revenue"), numero: true }, { titulo: tx("v.t.orders"), numero: true, formato: "0" }], filas: resumen.serie.map((p) => [p.key, p.revenue, p.orders]) },
        { nombre: tx("v.sheet.status"), columnas: [{ titulo: tx("ped.col.status") }, { titulo: tx("v.t.orders"), numero: true, formato: "0" }, { titulo: "USD", numero: true }], filas: resumen.porEstado.map((e) => [estado(e.status), e.count, e.usd]) },
        ...([[tx("v.sheet.payment"), resumen.porPago], [tx("v.sheet.delivery"), resumen.porEntrega], [tx("v.sheet.province"), resumen.porProvincia]] as [string, Grupo[]][]).map(([nombre, gs]) => ({
          nombre, columnas: [{ titulo: tx("v.t.label") }, { titulo: tx("v.t.orders"), numero: true, formato: "0" }, { titulo: tx("v.t.revenue"), numero: true }], filas: gs.map((g) => [g.label, g.count, g.usd]),
        })),
        { nombre: tx("v.sheet.category"), columnas: [{ titulo: tx("v.t.label") }, { titulo: tx("v.t.units"), numero: true, formato: "0" }, { titulo: tx("v.t.revenue"), numero: true }], filas: resumen.porCategoria.map((g) => [g.label, g.count, g.usd]) },
        { nombre: tx("v.sheet.products"), columnas: [{ titulo: tx("v.t.product") }, { titulo: tx("v.t.units"), numero: true, formato: "0" }, { titulo: tx("v.t.revenue"), numero: true }], filas: resumen.productos.map((p) => [p.name, p.units, p.usd]) },
        {
          nombre: tx("v.sheet.orders"),
          columnas: [{ titulo: tx("ped.col.number"), numero: true, formato: "0" }, { titulo: tx("ped.col.date") }, { titulo: tx("ped.col.customer") }, { titulo: tx("ped.col.status") }, { titulo: tx("ped.col.paid") }, { titulo: tx("ped.col.payment") }, { titulo: tx("ped.col.delivery") }, { titulo: tx("ped.col.province") }, { titulo: tx("v.t.units"), numero: true, formato: "0" }, { titulo: tx("ped.col.discount"), numero: true }, { titulo: tx("ped.col.shipping"), numero: true }, { titulo: tx("ped.col.total"), numero: true }],
          filas: detalle.map((d) => [d.number, fechaHora(d.createdAt), d.customerName, estado(d.status), d.paid ? tx("ped.paid") : tx("ped.unpaid"), d.payment, d.delivery, d.province, d.units, d.discountUsd, d.shippingUsd, d.totalUsd]),
        },
      ];
      const titulo = tx("v.report");
      if (tipo === "xlsx") await exportarExcel(titulo, hojas, imagenes);
      else {
        await exportarPdf(n(tx("v.report")), rango, [
          { tipo: "cifras", cifras: [...cifras, ...secundarias].map((c) => ({ etiqueta: c.label, valor: c.valor, nota: c.hint })) },
          ...imagenes.map((im, i) => ({ tipo: "imagen" as const, imagen: im, mitad: i > 0 })),
          { tipo: "tabla", titulo: tx("v.c.top"), hoja: { ...hojas[7], filas: hojas[7].filas.slice(0, 25) } },
          { tipo: "tabla", titulo: tx("v.sheet.orders"), hoja: hojas[8] },
        ]);
      }
    } finally {
      setExportando(false);
    }
  }

  const sinDatos = tx("v.noData");
  return (
    <div className="space-y-4">
      {/* Periodo y exportación: una sola fila por encima de todo */}
      <div className="adm-panel flex flex-wrap items-center gap-2 px-3 py-2.5">
        <span className="mr-1 text-xs font-semibold text-slate-500">{tx("v.period")}</span>
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          {PERIODOS.map((p) => (
            <Link key={p} href={`/admin?p=${p}`} className={`btn btn-xs ${periodo.clave === p ? "btn-primary" : "btn-quiet"}`} aria-current={periodo.clave === p ? "true" : undefined}>
              {tx(`v.p.${p}` as "v.p.7")}
            </Link>
          ))}
        </div>
        <form action="/admin" className="flex flex-wrap items-center gap-1">
          <input type="hidden" name="p" value="custom" />
          <input type="date" name="desde" defaultValue={periodo.desde} className="input input-sm w-auto" aria-label={tx("dt.from")} />
          <span className="text-slate-400">–</span>
          <input type="date" name="hasta" defaultValue={periodo.hasta} className="input input-sm w-auto" aria-label={tx("dt.to")} />
          <button className={`btn btn-xs ${periodo.clave === "custom" ? "btn-primary" : "btn-ghost"}`}>{tx("v.apply")}</button>
        </form>
        <span className="text-xs text-slate-500">{rango}</span>
        <div className="relative ml-auto">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setMenu((v) => !v)} disabled={exportando} aria-haspopup="menu" aria-expanded={menu}>
            <Icon name={exportando ? "spinner" : "download"} size={14} className={exportando ? "animate-spin" : ""} /> {exportando ? tx("dt.exporting") : tx("v.exportAll")}
          </button>
          {menu && (
            <div role="menu" className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
              <button role="menuitem" type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => exportar("xlsx")}><Icon name="grid" size={14} /> {tx("dt.excel")}</button>
              <button role="menuitem" type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50" onClick={() => exportar("pdf")}><Icon name="download" size={14} /> {tx("dt.pdf")}</button>
            </div>
          )}
        </div>
      </div>

      {/* Cifras principales */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cifras.map((c) => (
          <div key={c.clave} className="adm-panel adm-panel-pad">
            <p className="text-xs font-semibold text-slate-500">{c.label}</p>
            <p className={`mt-1 font-display text-2xl font-extrabold tabular-nums ${c.tono === "warn" ? "text-[color:var(--color-emphasis-ink)]" : "text-navy"}`}>{c.valor}</p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
              <Delta valor={c.delta} malo={c.malo} sinPrevio={!previo} tx={tx} />
              <span>{c.hint}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {secundarias.map((c) => (
          <div key={c.label} className="adm-panel flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">{c.label}</p>
              <p className="truncate text-[11px] text-slate-400">{c.hint}</p>
            </div>
            <div className="text-right">
              <p className="whitespace-nowrap font-display text-lg font-bold tabular-nums text-navy">{c.valor}</p>
              <Delta valor={c.delta} malo={c.malo} sinPrevio={!previo} tx={tx} compacto />
            </div>
          </div>
        ))}
      </div>

      <ChartCard
        title={tx("v.c.trend")}
        hint={metrica === "revenue" ? tx("v.k.revenueHint") : tx("v.k.ordersHint")}
        build={gTendencia}
        height={280}
        fileName="ventas-tendencia"
        empty={vacio}
        emptyText={sinDatos}
        extra={
          <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5" role="group">
            <button type="button" className={`btn btn-xs ${metrica === "revenue" ? "btn-primary" : "btn-quiet"}`} aria-pressed={metrica === "revenue"} onClick={() => setMetrica("revenue")}>{tx("v.c.revenue")}</button>
            <button type="button" className={`btn btn-xs ${metrica === "orders" ? "btn-primary" : "btn-quiet"}`} aria-pressed={metrica === "orders"} onClick={() => setMetrica("orders")}>{tx("v.c.ordersLine")}</button>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title={tx("v.c.funnel")} hint={tx("v.c.funnelHint")} build={gEstados} fileName="ventas-estados" empty={vacio} emptyText={sinDatos} />
        <ChartCard title={tx("v.c.payment")} build={gPago} fileName="ventas-formas-de-pago" empty={!resumen.porPago.some((g) => g.usd > 0)} emptyText={sinDatos} />
        <ChartCard title={tx("v.c.delivery")} build={gEntrega} fileName="ventas-entregas" empty={!resumen.porEntrega.length} emptyText={sinDatos} />
        <ChartCard title={tx("v.c.province")} build={gProvincia} fileName="ventas-provincias" empty={!resumen.porProvincia.some((g) => g.usd > 0)} emptyText={sinDatos} />
        <ChartCard title={tx("v.c.category")} build={gCategoria} fileName="ventas-categorias" empty={!resumen.porCategoria.length} emptyText={sinDatos} />
        <ChartCard title={tx("v.c.weekday")} build={gSemana} fileName="ventas-dia-semana" empty={vacio} emptyText={sinDatos} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <ChartCard className="lg:col-span-3" title={tx("v.c.top")} build={gProductos} height={Math.max(220, Math.min(10, resumen.productos.length) * 30)} fileName="ventas-productos" empty={!resumen.productos.length} emptyText={sinDatos} />
        <section className="adm-panel lg:col-span-2">
          <div className="flex items-center justify-between gap-2 px-4 pt-3.5">
            <h2 className="font-display text-sm font-bold text-navy">{tx("v.recent")}</h2>
            <Link href="/admin/pedidos" className="text-xs font-semibold text-[color:var(--color-action)] hover:underline">{tx("v.seeAll")} →</Link>
          </div>
          {!recientes.length ? <p className="px-4 py-10 text-center text-sm text-slate-500">{sinDatos}</p> : (
            <div className="adm-scroll mt-2">
              <table className="adm-table">
                <tbody>
                  {recientes.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/admin/pedidos?q=${o.number}`} className="font-mono text-xs font-semibold text-navy hover:underline">#{o.number}</Link>
                        <span className="block text-xs text-slate-500">{o.customerName}</span>
                      </td>
                      <td><Badge tone={TONO_ESTADO[o.status] ?? "mute"}>{estado(o.status)}</Badge></td>
                      <td className="text-right font-semibold tabular-nums">{usd(o.totalUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Delta({ valor, malo, sinPrevio, tx, compacto }: { valor: number | null; malo?: boolean; sinPrevio: boolean; tx: ReturnType<typeof useAdmT>["tx"]; compacto?: boolean }) {
  if (sinPrevio) return compacto ? null : <span className="text-slate-400">{tx("v.noPrev")}</span>;
  if (valor === null) return null;
  const sube = valor > 0;
  const bueno = valor === 0 ? null : malo ? !sube : sube;
  const color = bueno === null ? "text-slate-500" : bueno ? "text-emerald-700" : "text-red-600";
  return (
    <span className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${color}`} title={tx("v.vsPrev")}>
      {valor === 0 ? "=" : sube ? "▲" : "▼"} {Math.abs(valor * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 })} %
      {!compacto && <span className="font-normal text-slate-400">&nbsp;{tx("v.vsPrev")}</span>}
    </span>
  );
}
