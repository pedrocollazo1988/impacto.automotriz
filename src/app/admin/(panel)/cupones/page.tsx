"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader, Panel, PanelPad, EmptyState, Badge, inputCls } from "@/components/admin/ui";
import DataTable, { usd, type Columna, type Filtro } from "@/components/admin/DataTable";
import { useAdmT } from "@/components/admin/useAdmT";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";

type C = { id: number; code: string; percentOff: number | null; amountOffUsd: string | null; minSubtotalUsd: string | null; maxUses: number | null; used: number; expiresAt: string | null; active: boolean; orders: number; discountedUsd: number };

const estadoDe = (c: C) => (!c.active ? "off" : c.expiresAt && new Date(c.expiresAt) < new Date() ? "expired" : c.maxUses && c.used >= c.maxUses ? "exhausted" : "active");
export default function Cupones() {
  const { t } = usePreferences();
  const [list, setList] = useState<C[]>([]); const [f, setF] = useState({ code: "", kind: "percent", value: "", min: "", maxUses: "", expiresAt: "" }); const [err, setErr] = useState("");
  const load = useCallback(() => { fetch("/api/admin/coupons").then((r) => r.json()).then(setList); }, []); useEffect(load, [load]);
  const create = async () => {
    const v = Number(f.value);
    const r = await fetch("/api/admin/coupons", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: f.code, percentOff: f.kind === "percent" ? v : null, amountOffUsd: f.kind === "amount" ? v : null, minSubtotalUsd: f.min ? Number(f.min) : null, maxUses: f.maxUses ? Number(f.maxUses) : null, expiresAt: f.expiresAt || null }) });
    const j = await r.json(); if (!r.ok) return setErr(j.error ?? t("adm.cupones.errForm")); setErr(""); setF({ code: "", kind: "percent", value: "", min: "", maxUses: "", expiresAt: "" }); load();
  };
  return (
    <>
      <PageHeader title={t("adm.cupones.title")} subtitle={t("adm.cupones.subtitle")} />
      <PanelPad className="mb-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="space-y-1"><span className="block text-xs font-semibold text-slate-600">{t("adm.cupones.code")}</span><input className={`${inputCls} w-40 font-mono uppercase`} placeholder="VERANO10" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-slate-600">{t("adm.cupones.type")}</span><select className={inputCls} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="percent">{t("adm.cupones.typePercent")}</option><option value="amount">{t("adm.cupones.typeAmount")}</option></select></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-slate-600">{t("adm.cupones.value")}</span><input className={`${inputCls} w-24`} type="number" placeholder="10" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-slate-600">{t("adm.cupones.min")}</span><input className={`${inputCls} w-28`} type="number" placeholder="0" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} /></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-slate-600">{t("adm.cupones.maxUses")}</span><input className={`${inputCls} w-24`} type="number" placeholder="∞" value={f.maxUses} onChange={(e) => setF({ ...f, maxUses: e.target.value })} /></label>
          <label className="space-y-1"><span className="block text-xs font-semibold text-slate-600">{t("adm.cupones.expires")}</span><input className={inputCls} type="date" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></label>
          <button className="btn btn-primary" onClick={create}><Icon name="plus" size={14} /> {t("adm.cupones.create")}</button>
        </div>
        {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      </PanelPad>
      <Panel>
        {!list.length ? <EmptyState icon="tag" title={t("adm.cupones.emptyTitle")} hint={t("adm.cupones.emptyHint")} /> : (
          <TablaCupones list={list} load={load} />
        )}
      </Panel>
    </>);
}

function TablaCupones({ list, load }: { list: C[]; load: () => void }) {
  const { t } = usePreferences();
  const { tx } = useAdmT();
  const etiqueta = useMemo(() => ({ active: tx("cup.active"), expired: tx("cup.expired"), exhausted: tx("cup.exhausted"), off: t("adm.cupones.inactive") }), [t, tx]);
  const tono = { active: "ok", expired: "warn", exhausted: "warn", off: "mute" } as const;
  const columnas = useMemo<Columna<C>[]>(() => [
    { key: "code", label: t("adm.cupones.code"), value: (c) => c.code, className: "font-mono text-xs font-semibold" },
    { key: "discount", label: t("adm.cupones.discount"), value: (c) => (c.percentOff ? `${c.percentOff}%` : `${Number(c.amountOffUsd).toFixed(2)} USD`), sortable: false },
    { key: "min", label: t("adm.cupones.minimum"), value: (c) => (c.minSubtotalUsd ? Number(c.minSubtotalUsd) : null), numeric: true },
    { key: "uses", label: t("adm.cupones.uses"), value: (c) => c.used, exportValue: (c) => `${c.used}${c.maxUses ? `/${c.maxUses}` : ""}`, render: (c) => `${c.used}${c.maxUses ? `/${c.maxUses}` : ""}`, numeric: true },
    { key: "orders", label: tx("cup.col.orders"), value: (c) => c.orders, numeric: true, format: "0" },
    { key: "discounted", label: tx("cup.col.discounted"), value: (c) => c.discountedUsd, render: (c) => usd(c.discountedUsd), numeric: true },
    { key: "expires", label: t("adm.cupones.expires"), value: (c) => c.expiresAt?.slice(0, 10) ?? null, className: "text-slate-500" },
    { key: "status", label: tx("cup.col.status"), value: (c) => etiqueta[estadoDe(c)], render: (c) => <Badge tone={tono[estadoDe(c)]}>{etiqueta[estadoDe(c)]}</Badge> },
  ], [t, tx, etiqueta]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtros = useMemo<Filtro<C>[]>(() => [
    { key: "status", label: tx("cup.col.status"), get: estadoDe, options: (["active", "expired", "exhausted", "off"] as const).map((v) => ({ value: v, label: etiqueta[v] })) },
  ], [tx, etiqueta]);
  return (
    <DataTable
      rows={list}
      columns={columnas}
      rowKey={(c) => c.id}
      filters={filtros}
      exportName={t("adm.cupones.title")}
      rowClassName={(c) => (c.active ? "" : "text-slate-400")}
      actions={(c) => c.active ? (
        <button className="btn btn-danger btn-xs" onClick={async () => { await fetch(`/api/admin/coupons?id=${c.id}`, { method: "DELETE" }); load(); }}><Icon name="close" size={12} /> {t("adm.cupones.deactivate")}</button>
      ) : null}
    />
  );
}
