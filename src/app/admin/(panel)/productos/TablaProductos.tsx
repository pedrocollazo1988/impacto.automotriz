"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/brand/Icon";
import cargadorImagen from "@/lib/cargador-imagen";
import { Badge, Modal } from "@/components/admin/ui";
import DataTable, { usd, type Columna, type Filtro } from "@/components/admin/DataTable";
import { useAdmT } from "@/components/admin/useAdmT";
import { usePreferences } from "@/components/site/Preferences";
import { MOTIVOS_RETIRADA, motivoTexto } from "@/lib/pedido-i18n";

export type FilaProductoAdmin = {
  id: number; active: boolean; slug: string; image: string | null; sku: string; name: string; category: string; brand: string; system: string;
  priceUsd: number; compareAtUsd: number | null; stock: number; lowStockAt: number; weekProduct: boolean; featured: boolean;
  variants: number; sold: number; rating: number | null; reviews: number; views: number;
};
type Props = { filas: FilaProductoAdmin[]; puedeEliminar: boolean; inicial?: Record<string, string> };

const unicos = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")).map((v) => ({ value: v, label: v }));
/** Miniatura de 96 px por el optimizador (fotos propias); las externas, tal cual. */
const miniatura = (src: string) => (src.startsWith("/") && !/\.svg(\?|$)/i.test(src) ? cargadorImagen({ src, width: 96, quality: 75 }) : src);
const nivel = (p: FilaProductoAdmin) => (p.stock <= 0 ? "out" : p.stock <= p.lowStockAt ? "low" : "ok");

export default function TablaProductos({ filas, puedeEliminar, inicial }: Props) {
  const { lang, t } = usePreferences();
  const { tx } = useAdmT();
  const router = useRouter();
  const [aBorrar, setABorrar] = useState<FilaProductoAdmin | null>(null);
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [motivo, setMotivo] = useState<string>(MOTIVOS_RETIRADA[0]);
  const [detalle, setDetalle] = useState("");
  // Tras borrar, la fila desaparece al instante aunque `router.refresh()` tarde
  // en traer los datos nuevos (o los sirva de su caché).
  const [eliminados, setEliminados] = useState<Set<number>>(new Set());
  const [restaurando, setRestaurando] = useState<number | null>(null);
  const [mostrados, setMostrados] = useState<Set<number>>(new Set());
  const base = useMemo(
    () => filas.map((f) => (eliminados.has(f.id) ? { ...f, active: false } : mostrados.has(f.id) ? { ...f, active: true } : f)),
    [filas, eliminados, mostrados],
  );

  const columnas = useMemo<Columna<FilaProductoAdmin>[]>(() => [
    { key: "sku", label: t("adm.prod.colSku"), value: (p) => p.sku, className: "font-mono text-xs" },
    {
      key: "name", label: t("adm.prod.colProduct"), value: (p) => p.name, className: "font-medium",
      render: (p) => (
        <span className="flex items-center gap-3">
          <span className="adm-thumb" aria-hidden="true">
            {p.image ? <img src={miniatura(p.image)} alt="" loading="lazy" decoding="async" /> : <Icon name="cube" size={16} />}
          </span>
          <span className="min-w-0">
            <Link href={`/admin/productos/${p.id}`} className="hover:underline">{p.name}</Link>
            {p.weekProduct && <span className="badge badge-warn ml-2">{t("adm.prod.week")}</span>}
            {!p.active && <span className="badge badge-mute ml-2">{tx("pro.hidden")}</span>}
          </span>
        </span>
      ),
    },
    { key: "category", label: t("adm.prod.colCategory"), value: (p) => p.category, className: "text-slate-500" },
    { key: "brand", label: tx("pro.col.brand"), value: (p) => p.brand, className: "text-slate-500" },
    { key: "system", label: t("adm.shell.parts"), value: (p) => p.system, hidden: true },
    { key: "price", label: t("adm.prod.colPrice"), value: (p) => p.priceUsd, render: (p) => usd(p.priceUsd), numeric: true },
    {
      key: "stock", label: t("adm.prod.stock"), value: (p) => p.stock, numeric: true, format: "0",
      render: (p) => (nivel(p) === "out" ? <Badge tone="danger">{tx("pro.stockOut")}</Badge> : nivel(p) === "low" ? <span className="badge badge-danger">{p.stock} · {t("adm.prod.low")}</span> : <span>{p.stock}</span>),
    },
    { key: "variants", label: tx("pro.col.variants"), value: (p) => p.variants, numeric: true, format: "0", hidden: true },
    { key: "sold", label: tx("pro.col.sold"), value: (p) => p.sold, numeric: true, format: "0" },
    { key: "rating", label: tx("pro.col.rating"), value: (p) => (p.rating == null ? null : Math.round(p.rating * 10) / 10), numeric: true, render: (p) => (p.rating == null ? <span className="text-slate-400">—</span> : <span title={`${p.reviews}`}>★ {p.rating.toFixed(1)}</span>) },
    { key: "views", label: tx("pro.col.views"), value: (p) => p.views, numeric: true, format: "0", hidden: true },
  ], [t, tx]);

  const filtros = useMemo<Filtro<FilaProductoAdmin>[]>(() => [
    { key: "category", label: tx("pro.filter.category"), get: (p) => p.category, options: unicos(base.map((p) => p.category)) },
    { key: "brand", label: tx("pro.filter.brand"), get: (p) => p.brand, options: unicos(base.map((p) => p.brand)) },
    { key: "visible", label: tx("pro.filter.visibility"), get: (p) => (p.active ? "on" : "off"), options: [{ value: "on", label: tx("pro.visible") }, { value: "off", label: tx("pro.hiddenMany") }] },
    { key: "stock", label: tx("pro.filter.stock"), get: nivel, options: [{ value: "out", label: tx("pro.stockOut") }, { value: "low", label: tx("pro.stockLow") }, { value: "ok", label: tx("pro.stockOk") }] },
  ], [base, tx]);

  async function mostrar(p: FilaProductoAdmin) {
    setRestaurando(p.id);
    setError(null);
    try {
      const r = await fetch("/api/admin/products", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, active: true }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `${tx("pro.restoreFailed")} (${r.status})`);
      setMostrados((s) => new Set(s).add(p.id));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("pro.restoreFailed"));
    } finally {
      setRestaurando(null);
    }
  }

  async function eliminar() {
    if (!aBorrar) return;
    const victima = aBorrar;
    setBorrando(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ id: String(victima.id), motivo, detalle });
      const r = await fetch(`/api/admin/products?${qs}`, { method: "DELETE" });
      if (!r.ok) {
        const cuerpo = await r.json().catch(() => ({}));
        throw new Error(cuerpo.error || `${t("adm.prod.deleteFailed")} (${r.status})`);
      }
      setEliminados((s) => new Set(s).add(victima.id));
      setABorrar(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("adm.prod.deleteFailed"));
    } finally {
      setBorrando(false);
    }
  }

  return (
    <>
      {error && (
        <p role="alert" className="m-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <DataTable
        rows={base}
        columns={columnas}
        rowKey={(p) => p.id}
        filters={filtros}
        initialSort={{ key: "stock", dir: "asc" }}
        baseFilters={{ visible: "on" }}
        initialFilters={inicial}
        rowClassName={(p) => (p.active ? "" : "opacity-70")}
        exportName={t("adm.prod.title")}
        caption={t("adm.prod.activeProducts")}
        actions={(p) => (
          <div className="flex justify-end gap-1">
            <Link className="btn btn-quiet btn-xs" href={`/admin/productos/${p.id}`}>
              {t("adm.prod.edit")}
            </Link>
            {!p.active ? (
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => mostrar(p)} disabled={restaurando === p.id}>
                <Icon name={restaurando === p.id ? "spinner" : "eye"} size={12} className={restaurando === p.id ? "animate-spin" : ""} /> {tx("pro.restore")}
              </button>
            ) : puedeEliminar ? (
              <button
                type="button"
                className="btn btn-danger btn-xs"
                onClick={() => {
                  setError(null);
                  setMotivo(MOTIVOS_RETIRADA[0]);
                  setDetalle("");
                  setABorrar(p);
                }}
                aria-label={`${t("adm.prod.delete")} ${p.name}`}
              >
                <Icon name="trash" size={12} /> {t("adm.prod.delete")}
              </button>
            ) : (
              <span className="px-1 text-[11px] text-slate-400">{t("adm.prod.adminOnly")}</span>
            )}
          </div>
        )}
      />

      <Modal open={!!aBorrar} title={t("adm.prod.deleteTitle")} onClose={() => (borrando ? null : setABorrar(null))}>
        <p className="text-sm text-slate-600">
          {t("adm.prod.deleteConfirmLead")} <strong className="text-navy">{aBorrar?.name}</strong>? {t("adm.prod.deleteConfirmTail")}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {t("adm.prod.deleteKeepHistory")}
        </p>
        <label className="mt-4 block text-xs font-semibold text-slate-600">
          {t("adm.prod.reason")}
          <select className="input mt-1" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
            {MOTIVOS_RETIRADA.map((v) => <option key={v} value={v}>{motivoTexto(v, lang)}</option>)}
          </select>
        </label>
        <label className="mt-2 block text-xs font-semibold text-slate-600">
          {t("adm.prod.detailOptional")}
          <input className="input mt-1" value={detalle} onChange={(e) => setDetalle(e.target.value)} maxLength={300} placeholder={t("adm.prod.detailPlaceholder")} />
        </label>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setABorrar(null)} disabled={borrando}>
            {t("adm.prod.cancel")}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={eliminar} disabled={borrando}>
            {borrando ? t("adm.prod.deleting") : t("adm.prod.deleteYes")}
          </button>
        </div>
      </Modal>
    </>
  );
}
