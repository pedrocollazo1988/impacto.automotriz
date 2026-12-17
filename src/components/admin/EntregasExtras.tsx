"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Icon from "@/components/brand/Icon";
import { Badge, Field, Modal } from "@/components/admin/ui";
import { useAdmT } from "./useAdmT";
import { pedir } from "./pedir";
import type { ClaveAdmin } from "@/lib/admin/textos";

// Altas, cambios y bajas de lo que rodea a la entrega: métodos (nombre, tipo,
// plazo, activo), puntos de recogida, franjas horarias y servicios extra. Todo
// va contra /api/admin/logistica/<entidad>, que ya validaba y auditaba.

type Prov = { id: number; name: string; municipalities: { id: number; name: string }[] };
type Valor = string | number | boolean | null;
type Fila = Record<string, Valor> & { id: number };
type Campo = {
  k: string; label: ClaveAdmin; tipo: "text" | "area" | "int" | "money" | "bool" | "select" | "hora" | "prov" | "mun" | "metodo";
  opciones?: { v: string; l: ClaveAdmin }[]; req?: boolean; ancho?: "full"; hint?: ClaveAdmin;
};
type Entidad = { id: "methods" | "pickup-points" | "slots" | "addons"; tab: ClaveAdmin; lead: ClaveAdmin; icono: string; borrar: boolean; campos: Campo[]; vacio: Record<string, Valor>; titulo: (f: Fila) => string; detalle: (f: Fila, ctx: Ctx) => string };
type Ctx = { tx: (k: ClaveAdmin, v?: Record<string, string | number>) => string; provs: Prov[]; metodos: Fila[] };

const TIPOS: { v: string; l: ClaveAdmin }[] = [
  { v: "HOME_DELIVERY", l: "ent.kind.HOME_DELIVERY" },
  { v: "STORE_PICKUP", l: "ent.kind.STORE_PICKUP" },
  { v: "COURIER", l: "ent.kind.COURIER" },
  { v: "AGREED_POINT", l: "ent.kind.AGREED_POINT" },
];
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const usd = (n: unknown) => `${Number(n ?? 0).toFixed(2)} USD`;

const ENTIDADES: Entidad[] = [
  {
    id: "methods", tab: "ent.tab.methods", lead: "ent.lead.methods", icono: "truck", borrar: false,
    vacio: { code: "", name: "", nameEn: "", kind: "HOME_DELIVERY", description: "", descriptionEn: "", active: true, sortOrder: 0, baseFee: 0, freeFromUsd: null, etaMinDays: 1, etaMaxDays: 3, requiresAddress: true, cashOnDelivery: false },
    campos: [
      { k: "name", label: "ent.f.name", tipo: "text", req: true },
      { k: "nameEn", label: "ent.f.nameEn", tipo: "text" },
      { k: "code", label: "ent.f.code", tipo: "text", req: true, hint: "ent.h.code" },
      { k: "kind", label: "ent.f.kind", tipo: "select", opciones: TIPOS },
      { k: "description", label: "ent.f.description", tipo: "area", ancho: "full" },
      { k: "descriptionEn", label: "ent.f.descriptionEn", tipo: "area", ancho: "full" },
      { k: "baseFee", label: "ent.f.baseFee", tipo: "money" },
      { k: "freeFromUsd", label: "ent.f.freeFrom", tipo: "money", hint: "ent.h.freeFrom" },
      { k: "etaMinDays", label: "ent.f.etaMin", tipo: "int" },
      { k: "etaMaxDays", label: "ent.f.etaMax", tipo: "int" },
      { k: "sortOrder", label: "ent.f.order", tipo: "int" },
      { k: "requiresAddress", label: "ent.f.requiresAddress", tipo: "bool" },
      { k: "cashOnDelivery", label: "ent.f.cod", tipo: "bool" },
      { k: "active", label: "ent.f.active", tipo: "bool" },
    ],
    titulo: (f) => String(f.name),
    detalle: (f, { tx }) => `${tx(`ent.kind.${f.kind}` as ClaveAdmin)} · ${usd(f.baseFee)} · ${tx("ent.days", { a: Number(f.etaMinDays), b: Number(f.etaMaxDays) })}`,
  },
  {
    id: "pickup-points", tab: "ent.tab.pickup", lead: "ent.lead.pickup", icono: "pin", borrar: true,
    vacio: { name: "", address: "", provinceId: null, municipalityId: null, phone: "", hours: "", readyHours: 24, active: true, sortOrder: 0 },
    campos: [
      { k: "name", label: "ent.f.name", tipo: "text", req: true },
      { k: "phone", label: "ent.f.phone", tipo: "text" },
      { k: "address", label: "ent.f.address", tipo: "text", req: true, ancho: "full" },
      { k: "provinceId", label: "ent.f.province", tipo: "prov", req: true },
      { k: "municipalityId", label: "ent.f.municipality", tipo: "mun" },
      { k: "hours", label: "ent.f.hours", tipo: "text", hint: "ent.h.hours" },
      { k: "readyHours", label: "ent.f.readyHours", tipo: "int" },
      { k: "sortOrder", label: "ent.f.order", tipo: "int" },
      { k: "active", label: "ent.f.active", tipo: "bool" },
    ],
    titulo: (f) => String(f.name),
    detalle: (f, { provs }) => {
      const p = provs.find((x) => x.id === f.provinceId);
      const m = p?.municipalities.find((x) => x.id === f.municipalityId);
      return [f.address, m?.name, p?.name].filter(Boolean).join(" · ");
    },
  },
  {
    id: "slots", tab: "ent.tab.slots", lead: "ent.lead.slots", icono: "clock", borrar: true,
    vacio: { methodId: null, label: "", startMin: 540, maxOrders: 10, active: true },
    campos: [
      { k: "label", label: "ent.f.label", tipo: "text", req: true, hint: "ent.h.label" },
      { k: "methodId", label: "ent.f.method", tipo: "metodo", req: true },
      { k: "startMin", label: "ent.f.start", tipo: "hora" },
      { k: "maxOrders", label: "ent.f.maxOrders", tipo: "int" },
      { k: "active", label: "ent.f.active", tipo: "bool" },
    ],
    titulo: (f) => String(f.label),
    detalle: (f, { tx, metodos }) => `${metodos.find((m) => m.id === f.methodId)?.name ?? "—"} · ${hhmm(Number(f.startMin))} · ${tx("ent.max", { n: Number(f.maxOrders) })}`,
  },
  {
    id: "addons", tab: "ent.tab.addons", lead: "ent.lead.addons", icono: "wrench", borrar: true,
    vacio: { code: "", name: "", description: "", priceUsd: 0, active: true },
    campos: [
      { k: "name", label: "ent.f.name", tipo: "text", req: true },
      { k: "code", label: "ent.f.code", tipo: "text", req: true, hint: "ent.h.code" },
      { k: "priceUsd", label: "ent.f.price", tipo: "money" },
      { k: "description", label: "ent.f.description", tipo: "area", ancho: "full" },
      { k: "active", label: "ent.f.active", tipo: "bool" },
    ],
    titulo: (f) => String(f.name),
    detalle: (f) => usd(f.priceUsd),
  },
];

/** Prisma devuelve los Decimal como texto: se pasan a número para el formulario. */
const numerica = (f: Record<string, unknown>): Fila => {
  const out: Record<string, Valor> = {};
  for (const [k, v] of Object.entries(f)) out[k] = typeof v === "string" && /^(baseFee|freeFromUsd|priceUsd)$/.test(k) ? Number(v) : (v as Valor);
  return out as Fila;
};

export default function EntregasExtras({ provs }: { provs: Prov[] }) {
  const { tx } = useAdmT();
  const [tab, setTab] = useState<Entidad["id"]>("methods");
  const [datos, setDatos] = useState<Partial<Record<Entidad["id"], Fila[]>>>({});
  const [editando, setEditando] = useState<{ ent: Entidad; fila: Record<string, Valor> } | null>(null);
  const [aBorrar, setABorrar] = useState<{ ent: Entidad; fila: Fila } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const ent = ENTIDADES.find((e) => e.id === tab)!;

  const cargar = useCallback(async (id: Entidad["id"]) => {
    try {
      const filas = await pedir<Record<string, unknown>[]>(`/api/admin/logistica/${id}`);
      setDatos((d) => ({ ...d, [id]: filas.map(numerica) }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => { cargar(tab); if (tab === "slots" && !datos.methods) cargar("methods"); }, [tab, cargar]); // eslint-disable-line react-hooks/exhaustive-deps

  const ctx: Ctx = useMemo(() => ({ tx, provs, metodos: datos.methods ?? [] }), [tx, provs, datos.methods]);
  const filas = datos[tab];

  async function guardar() {
    if (!editando) return;
    setOcupado(true);
    setError(null);
    try {
      const cuerpo: Record<string, Valor> = {};
      for (const c of editando.ent.campos) {
        let v = editando.fila[c.k];
        if (c.tipo === "text" || c.tipo === "area") v = typeof v === "string" ? v.trim() : v;
        if ((c.k === "nameEn" || c.k === "descriptionEn" || c.k === "description" || c.k === "phone" || c.k === "hours") && v === "") v = null;
        if (c.k === "freeFromUsd" && (v === "" || v === 0)) v = null;
        if ((c.tipo === "prov" || c.tipo === "mun" || c.tipo === "metodo") && (v === "" || v === 0)) v = null;
        cuerpo[c.k] = v;
      }
      if (editando.fila.id) cuerpo.id = editando.fila.id;
      await pedir(`/api/admin/logistica/${editando.ent.id}`, "POST", cuerpo);
      setEditando(null);
      setAviso(tx("ent.saved"));
      await cargar(editando.ent.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  async function borrar() {
    if (!aBorrar) return;
    setOcupado(true);
    setError(null);
    try {
      await pedir(`/api/admin/logistica/${aBorrar.ent.id}?id=${aBorrar.fila.id}`, "DELETE");
      setABorrar(null);
      setAviso(tx("ent.deleted"));
      await cargar(aBorrar.ent.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  const fijar = (k: string, v: Valor) => setEditando((e) => (e ? { ...e, fila: { ...e.fila, [k]: v, ...(k === "provinceId" ? { municipalityId: null } : {}) } } : e));

  return (
    <section className="adm-panel" aria-labelledby="ent-titulo">
      <div className="border-b border-slate-100 p-4">
        <h2 id="ent-titulo" className="font-display text-sm font-bold text-navy">{tx("ent.title")}</h2>
        <p className="mt-1 text-xs text-slate-500">{tx("ent.subtitle")}</p>
        <div role="tablist" className="mt-3 flex flex-wrap gap-1">
          {ENTIDADES.map((e) => (
            <button key={e.id} role="tab" type="button" aria-selected={tab === e.id} className={`btn btn-xs ${tab === e.id ? "btn-primary" : "btn-quiet"}`} onClick={() => { setTab(e.id); setAviso(null); setError(null); }}>
              <Icon name={e.icono} size={13} /> {tx(e.tab)}
            </button>
          ))}
        </div>
      </div>
      <div className="p-4" role="tabpanel">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="max-w-2xl text-sm text-slate-600">{tx(ent.lead)}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => { setError(null); setEditando({ ent, fila: { ...ent.vacio } }); }}>
            <Icon name="plus" size={14} /> {tx("ent.add")}
          </button>
        </div>
        {aviso && <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{aviso}</p>}
        {error && !editando && !aBorrar && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {!filas ? (
          <p className="text-sm text-slate-500"><Icon name="spinner" size={14} className="mr-1 inline animate-spin" />{tx("ent.loading")}</p>
        ) : !filas.length ? (
          <div className="adm-empty !py-8"><Icon name={ent.icono} size={26} /><p className="font-semibold text-navy">{tx("ent.empty")}</p></div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
            {filas.map((f) => (
              <li key={f.id} className={`flex flex-wrap items-center gap-3 px-3 py-2.5 ${f.active === false ? "opacity-60" : ""}`}>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                    {ent.titulo(f)}
                    <Badge tone={f.active === false ? "mute" : "ok"}>{f.active === false ? tx("ent.inactive") : tx("ent.active")}</Badge>
                  </span>
                  <span className="block truncate text-xs text-slate-500">{ent.detalle(f, ctx)}</span>
                </span>
                <span className="flex gap-1">
                  <button type="button" className="btn btn-quiet btn-xs" onClick={() => { setError(null); setEditando({ ent, fila: { ...f } }); }}><Icon name="edit" size={12} /> {tx("mar.edit")}</button>
                  {ent.borrar && <button type="button" className="btn btn-danger btn-xs" onClick={() => { setError(null); setABorrar({ ent, fila: f }); }} aria-label={`${tx("ent.delete")} ${ent.titulo(f)}`}><Icon name="trash" size={12} /></button>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal open={!!editando} size="lg" title={editando ? `${tx(editando.ent.tab)} · ${editando.fila.id ? tx("mar.edit") : tx("ent.add")}` : ""} onClose={() => (ocupado ? null : setEditando(null))}>
        {editando && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
            <div className="grid gap-3 sm:grid-cols-2">
              {editando.ent.campos.filter((c) => c.tipo !== "bool").map((c) => (
                <div key={c.k} className={c.ancho === "full" ? "sm:col-span-2" : ""}>
                  <Field label={tx(c.label)} hint={c.hint ? tx(c.hint) : undefined}>
                    <Entrada c={c} valor={editando.fila[c.k]} fila={editando.fila} fijar={fijar} provs={provs} metodos={datos.methods ?? []} tx={tx} />
                  </Field>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {editando.ent.campos.filter((c) => c.tipo === "bool").map((c) => (
                <label key={c.k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!editando.fila[c.k]} onChange={(e) => fijar(c.k, e.target.checked)} />{tx(c.label)}</label>
              ))}
            </div>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditando(null)} disabled={ocupado}>{tx("com.cancel")}</button>
              <button className="btn btn-primary btn-sm" disabled={ocupado}>{ocupado ? tx("com.saving") : tx("com.save")}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!aBorrar} title={tx("ent.delete")} onClose={() => (ocupado ? null : setABorrar(null))}>
        <p className="text-sm text-slate-600">{tx("ent.deleteLead", { name: aBorrar ? aBorrar.ent.titulo(aBorrar.fila) : "" })}</p>
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setABorrar(null)} disabled={ocupado}>{tx("com.cancel")}</button>
          <button type="button" className="btn btn-danger btn-sm" onClick={borrar} disabled={ocupado}>{tx("ent.deleteYes")}</button>
        </div>
      </Modal>
    </section>
  );
}

function Entrada({ c, valor, fila, fijar, provs, metodos, tx }: { c: Campo; valor: Valor; fila: Record<string, Valor>; fijar: (k: string, v: Valor) => void; provs: Prov[]; metodos: Fila[]; tx: Ctx["tx"] }) {
  const req = c.req || undefined;
  switch (c.tipo) {
    case "area":
      return <textarea className="input" rows={2} value={String(valor ?? "")} onChange={(e) => fijar(c.k, e.target.value)} />;
    case "int":
      return <input className="input" type="number" min={0} step={1} value={valor == null ? "" : Number(valor)} onChange={(e) => fijar(c.k, e.target.value === "" ? 0 : Math.max(0, Math.trunc(Number(e.target.value))))} required={req} />;
    case "money":
      return <input className="input" type="number" min={0} step="0.01" inputMode="decimal" value={valor == null ? "" : Number(valor)} onChange={(e) => fijar(c.k, e.target.value === "" ? null : Number(e.target.value))} />;
    case "hora":
      return <input className="input" type="time" step={900} value={hhmm(Number(valor ?? 0))} onChange={(e) => { const [h, m] = e.target.value.split(":").map(Number); fijar(c.k, (h || 0) * 60 + (m || 0)); }} />;
    case "select":
      return <select className="input" value={String(valor ?? "")} onChange={(e) => fijar(c.k, e.target.value)}>{c.opciones!.map((o) => <option key={o.v} value={o.v}>{tx(o.l)}</option>)}</select>;
    case "prov":
      return (
        <select className="input" value={valor == null ? "" : String(valor)} onChange={(e) => fijar(c.k, e.target.value ? Number(e.target.value) : null)} required={req}>
          <option value="">—</option>
          {provs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      );
    case "mun": {
      const p = provs.find((x) => x.id === fila.provinceId);
      return (
        <select className="input" value={valor == null ? "" : String(valor)} onChange={(e) => fijar(c.k, e.target.value ? Number(e.target.value) : null)} disabled={!p}>
          <option value="">{tx("ent.anyMunicipality")}</option>
          {p?.municipalities.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      );
    }
    case "metodo":
      return (
        <select className="input" value={valor == null ? "" : String(valor)} onChange={(e) => fijar(c.k, e.target.value ? Number(e.target.value) : null)} required={req}>
          <option value="">—</option>
          {metodos.map((m) => <option key={m.id} value={m.id}>{String(m.name)}</option>)}
        </select>
      );
    default:
      return <input className="input" value={String(valor ?? "")} onChange={(e) => fijar(c.k, c.k === "code" ? e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") : e.target.value)} required={req} maxLength={c.k === "code" ? 30 : 200} />;
  }
}
