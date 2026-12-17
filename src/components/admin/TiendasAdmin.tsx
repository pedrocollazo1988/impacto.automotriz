"use client";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/brand/Icon";
import { Badge, EmptyState, Field, inputCls, Modal, PageHeader, Panel } from "@/components/admin/ui";
import { useAdmT } from "@/components/admin/useAdmT";
import { leerCoordenadas, ubicacion } from "@/lib/ubicacion";
import { normalizarWhatsapp } from "@/lib/tiendas";

export type TiendaAdmin = {
  id: number; slug: string; name: string; provinceId: number; municipalityId: number; provinceName: string; municipalityName: string;
  address: string; reference: string | null; lat: number | null; lng: number | null;
  phone: string | null; phone2: string | null; whatsapp: string | null; email: string | null; hours: string | null; hoursEn: string | null;
  isMain: boolean; pickup: boolean; active: boolean; sortOrder: number; unidades: number; productos: number;
};
type Opt = { id: number; name: string };

const vacia = {
  id: undefined as number | undefined, name: "", provinceId: "", municipalityId: "", address: "", reference: "", pin: "",
  phone: "", phone2: "", whatsapp: "", email: "", hours: "", hoursEn: "", isMain: false, pickup: true, active: true, sortOrder: 0,
};
type Form = typeof vacia;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TELEFONO = /^\+?[\d\s()-]{6,25}$/;

/** Errores del formulario, campo a campo (el servidor vuelve a validarlo todo). */
function validar(f: Form, tx: ReturnType<typeof useAdmT>["tx"]): Partial<Record<keyof Form, string>> {
  const e: Partial<Record<keyof Form, string>> = {};
  if (f.name.trim().length < 3) e.name = tx("st.err.name");
  if (!f.provinceId) e.provinceId = tx("st.err.province");
  if (!f.municipalityId) e.municipalityId = tx("st.err.municipality");
  if (f.address.trim().length < 5) e.address = tx("st.err.address");
  if (f.pin.trim() && !leerCoordenadas(f.pin)) e.pin = tx("st.err.pin");
  if (f.phone.trim() && !TELEFONO.test(f.phone.trim())) e.phone = tx("st.err.phone");
  if (f.phone2.trim() && !TELEFONO.test(f.phone2.trim())) e.phone2 = tx("st.err.phone");
  if (f.whatsapp.trim() && !normalizarWhatsapp(f.whatsapp)) e.whatsapp = tx("st.err.whatsapp");
  if (f.email.trim() && !EMAIL.test(f.email.trim())) e.email = tx("st.err.email");
  return e;
}

export default function TiendasAdmin({ iniciales, puedeMover }: { iniciales: TiendaAdmin[]; puedeMover: boolean }) {
  const { tx, lang } = useAdmT();
  const [tiendas, setTiendas] = useState(iniciales);
  const [editando, setEditando] = useState<Form | null>(null);
  const [errores, setErrores] = useState<Partial<Record<keyof Form, string>>>({});
  const [moviendo, setMoviendo] = useState<TiendaAdmin | null>(null);
  const [destino, setDestino] = useState("");
  const [borrando, setBorrando] = useState<TiendaAdmin | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [provs, setProvs] = useState<Opt[]>([]);
  const [muns, setMuns] = useState<Opt[]>([]);

  useEffect(() => { fetch("/api/geo").then((r) => r.json()).then(setProvs).catch(() => {}); }, []);
  const provinciaForm = editando?.provinceId ?? "";
  useEffect(() => {
    setMuns([]);
    if (!provinciaForm) return;
    fetch(`/api/geo?provinceId=${encodeURIComponent(provinciaForm)}`).then((r) => r.json()).then(setMuns).catch(() => {});
  }, [provinciaForm]);

  const recargar = async () => {
    const r = await fetch("/api/admin/tiendas");
    if (r.ok) setTiendas(await r.json());
  };
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setEditando((f) => (f ? { ...f, [k]: v } : f));
    setErrores((e) => ({ ...e, [k]: undefined }));
  };

  const abrir = (x?: TiendaAdmin) => {
    setErrores({});
    setEditando(x ? {
      id: x.id, name: x.name, provinceId: String(x.provinceId), municipalityId: String(x.municipalityId), address: x.address, reference: x.reference ?? "",
      pin: x.lat != null && x.lng != null ? `${x.lat}, ${x.lng}` : "", phone: x.phone ?? "", phone2: x.phone2 ?? "", whatsapp: x.whatsapp ?? "",
      email: x.email ?? "", hours: x.hours ?? "", hoursEn: x.hoursEn ?? "", isMain: x.isMain, pickup: x.pickup, active: x.active, sortOrder: x.sortOrder,
    } : { ...vacia, isMain: tiendas.length === 0, sortOrder: tiendas.length });
  };

  const guardar = async () => {
    if (!editando) return;
    const e = validar(editando, tx);
    setErrores(e);
    if (Object.values(e).some(Boolean)) return;
    setOcupado(true); setAviso(null);
    try {
      const { provinceId, municipalityId, sortOrder, ...resto } = editando;
      void provinceId;
      const r = await fetch("/api/admin/tiendas", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...resto, municipalityId: Number(municipalityId), sortOrder: Number(sortOrder) || 0 }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? tx("st.errSave"));
      await recargar();
      setEditando(null);
      setAviso({ tipo: "ok", texto: tx("st.saved") });
    } catch (err) {
      setAviso({ tipo: "error", texto: err instanceof Error ? err.message : tx("st.errSave") });
    } finally { setOcupado(false); }
  };

  const mover = async () => {
    if (!moviendo || !destino) return;
    setOcupado(true); setAviso(null);
    try {
      const r = await fetch("/api/admin/tiendas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "traspaso", fromId: moviendo.id, toId: Number(destino) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? tx("st.errSave"));
      await recargar();
      setAviso({ tipo: "ok", texto: tx("st.moved", { n: d.movidos ?? 0 }) });
      setMoviendo(null); setDestino("");
    } catch (err) {
      setAviso({ tipo: "error", texto: err instanceof Error ? err.message : tx("st.errSave") });
    } finally { setOcupado(false); }
  };

  const eliminar = async () => {
    if (!borrando) return;
    setOcupado(true); setAviso(null);
    try {
      const r = await fetch(`/api/admin/tiendas?id=${borrando.id}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? tx("st.errSave"));
      await recargar();
      setAviso({ tipo: "ok", texto: tx("st.deleted") });
      setBorrando(null);
    } catch (err) {
      setAviso({ tipo: "error", texto: err instanceof Error ? err.message : tx("st.errSave") });
      setBorrando(null);
    } finally { setOcupado(false); }
  };

  // Vista previa del mapa mientras se escribe la dirección o se pega el pin.
  const previa = useMemo(() => {
    if (!editando || editando.address.trim().length < 5) return null;
    return ubicacion(editando.address, editando.pin, lang === "en" ? "en" : "es");
  }, [editando, lang]);

  const err = (k: keyof Form) => errores[k] ? <span role="alert" className="block text-xs font-semibold text-red-600">{errores[k]}</span> : null;
  const cls = (k: keyof Form) => `${inputCls} ${errores[k] ? "!border-red-400" : ""}`;

  return (
    <>
      <PageHeader title={tx("st.title")} subtitle={tx("st.subtitle")} actions={
        <button className="btn btn-primary btn-sm" onClick={() => abrir()}><Icon name="plus" size={15} /> {tx("st.new")}</button>
      } />
      {aviso && <p role="status" className={`mb-4 rounded-xl px-4 py-2.5 text-sm font-semibold ${aviso.tipo === "ok" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{aviso.texto}</p>}

      {tiendas.length === 0 ? (
        <Panel><EmptyState icon="pin" title={tx("st.emptyTitle")} hint={tx("st.emptyHint")} /></Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tiendas.map((x) => (
            <Panel key={x.id} className={`flex flex-col p-4 ${x.active ? "" : "opacity-70"}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-bold text-navy">{x.name}</p>
                  <p className="text-xs text-slate-500">{x.municipalityName}, {x.provinceName}</p>
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  {x.isMain && <Badge tone="info">{tx("st.main")}</Badge>}
                  {!x.active && <Badge tone="mute">{tx("st.inactive")}</Badge>}
                  {x.pickup && x.active && <Badge tone="ok">{tx("st.pickup")}</Badge>}
                </div>
              </div>
              <p className="mt-2 text-sm text-slate-600">{x.address}</p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                {x.phone && <span className="inline-flex items-center gap-1"><Icon name="phone" size={12} /> {x.phone}</span>}
                {x.whatsapp && <span className="inline-flex items-center gap-1"><Icon name="whatsapp" size={12} /> +{x.whatsapp}</span>}
                {x.email && <span className="inline-flex items-center gap-1"><Icon name="mail" size={12} /> {x.email}</span>}
                {x.lat == null && <span className="inline-flex items-center gap-1 text-amber-700"><Icon name="info" size={12} /> {tx("st.noPin")}</span>}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                <div><p className="font-display text-lg font-extrabold text-navy">{x.unidades}</p><p className="text-[11px] uppercase tracking-wide text-slate-500">{tx("st.units")}</p></div>
                <div><p className="font-display text-lg font-extrabold text-navy">{x.productos}</p><p className="text-[11px] uppercase tracking-wide text-slate-500">{tx("st.products")}</p></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="btn btn-ghost btn-sm" onClick={() => abrir(x)}><Icon name="edit" size={14} /> {tx("st.edit")}</button>
                {puedeMover && x.unidades > 0 && tiendas.length > 1 && (
                  <button className="btn btn-ghost btn-sm" onClick={() => { setMoviendo(x); setDestino(""); }}><Icon name="truck" size={14} /> {tx("st.move")}</button>
                )}
                <a className="btn btn-ghost btn-sm" href={`/tiendas#${x.slug}`} target="_blank" rel="noopener"><Icon name="eye" size={14} /> {tx("st.view")}</a>
                {!x.isMain && (
                  <button className="btn btn-quiet btn-sm ml-auto !text-red-600" onClick={() => setBorrando(x)} aria-label={tx("st.delete")}><Icon name="trash" size={14} /></button>
                )}
              </div>
            </Panel>
          ))}
        </div>
      )}
      <p className="mt-4 flex items-start gap-1.5 text-xs text-slate-500"><Icon name="info" size={13} className="mt-0.5 shrink-0" /> {tx("st.stockHint")}</p>

      <Modal open={!!editando} size="lg" title={editando?.id ? tx("st.editTitle") : tx("st.newTitle")} onClose={() => setEditando(null)}>
        {editando && (
          <form noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }} className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label={tx("st.f.name")}><input className={cls("name")} value={editando.name} maxLength={120} onChange={(e) => set("name", e.target.value)} placeholder={tx("st.f.namePh")} />{err("name")}</Field></div>
            <Field label={tx("st.f.province")}>
              <select className={cls("provinceId")} value={editando.provinceId} onChange={(e) => { set("provinceId", e.target.value); set("municipalityId", ""); }}>
                <option value="">—</option>{provs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>{err("provinceId")}
            </Field>
            <Field label={tx("st.f.municipality")}>
              <select className={cls("municipalityId")} value={editando.municipalityId} disabled={!muns.length} onChange={(e) => set("municipalityId", e.target.value)}>
                <option value="">—</option>{muns.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>{err("municipalityId")}
            </Field>
            <div className="sm:col-span-2"><Field label={tx("st.f.address")}><input className={cls("address")} value={editando.address} maxLength={300} onChange={(e) => set("address", e.target.value)} placeholder={tx("st.f.addressPh")} />{err("address")}</Field></div>
            <div className="sm:col-span-2"><Field label={tx("st.f.reference")}><input className={inputCls} value={editando.reference} maxLength={200} onChange={(e) => set("reference", e.target.value)} placeholder={tx("st.f.referencePh")} /></Field></div>
            <div className="sm:col-span-2">
              <Field label={tx("st.f.pin")} hint={tx("st.f.pinHint")}>
                <input className={cls("pin")} value={editando.pin} maxLength={600} onChange={(e) => set("pin", e.target.value)} placeholder="22.8136, -82.7623" />{err("pin")}
              </Field>
              {previa && (
                <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
                  <div className="relative aspect-[16/7] bg-slate-100"><iframe title={tx("st.f.preview")} src={previa.mapaSrc} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="absolute inset-0 h-full w-full border-0" /></div>
                  <p className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs text-slate-500">
                    <span>{previa.coords ? tx("st.f.pinOk") : tx("st.f.pinAddress")}</span>
                    <a href={previa.verMapa} target="_blank" rel="noopener" className="font-semibold text-[color:var(--color-action)] hover:underline">{tx("st.f.openMaps")}</a>
                  </p>
                </div>
              )}
            </div>
            <Field label={tx("st.f.phone")}><input className={cls("phone")} inputMode="tel" value={editando.phone} maxLength={30} onChange={(e) => set("phone", e.target.value)} placeholder="+53 5 0000000" />{err("phone")}</Field>
            <Field label={tx("st.f.phone2")}><input className={cls("phone2")} inputMode="tel" value={editando.phone2} maxLength={30} onChange={(e) => set("phone2", e.target.value)} />{err("phone2")}</Field>
            <Field label={tx("st.f.whatsapp")} hint={tx("st.f.whatsappHint")}><input className={cls("whatsapp")} inputMode="tel" value={editando.whatsapp} maxLength={25} onChange={(e) => set("whatsapp", e.target.value)} placeholder="53 5 4099988" />{err("whatsapp")}</Field>
            <Field label={tx("st.f.email")}><input className={cls("email")} type="email" value={editando.email} maxLength={160} onChange={(e) => set("email", e.target.value)} />{err("email")}</Field>
            <Field label={tx("st.f.hours")}><input className={inputCls} value={editando.hours} maxLength={160} onChange={(e) => set("hours", e.target.value)} placeholder={tx("st.f.hoursPh")} /></Field>
            <Field label={tx("st.f.hoursEn")}><input className={inputCls} value={editando.hoursEn} maxLength={160} onChange={(e) => set("hoursEn", e.target.value)} placeholder="Monday to Friday, 8:30 am to 4:30 pm" /></Field>
            <Field label={tx("st.f.order")}><input className={inputCls} type="number" min={0} max={9999} value={editando.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value))} /></Field>
            <div className="flex flex-col justify-end gap-2 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={editando.isMain} onChange={(e) => set("isMain", e.target.checked)} /> {tx("st.f.main")}</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={editando.pickup} onChange={(e) => set("pickup", e.target.checked)} /> {tx("st.f.pickup")}</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={editando.active} onChange={(e) => set("active", e.target.checked)} /> {tx("st.f.active")}</label>
            </div>
            <p className="text-xs text-slate-500 sm:col-span-2">{tx("st.f.mainHint")}</p>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button type="button" className="btn btn-ghost" onClick={() => setEditando(null)}>{tx("st.cancel")}</button>
              <button type="submit" className="btn btn-primary" disabled={ocupado}>{ocupado ? <Icon name="spinner" size={15} className="animate-spin" /> : <Icon name="check" size={15} />} {tx("st.save")}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!moviendo} size="md" title={tx("st.moveTitle")} onClose={() => setMoviendo(null)}>
        {moviendo && (
          <div className="space-y-3 text-sm">
            <p className="text-slate-600">{tx("st.moveText", { n: moviendo.unidades, tienda: moviendo.name })}</p>
            <Field label={tx("st.moveTo")}>
              <select className={inputCls} value={destino} onChange={(e) => setDestino(e.target.value)}>
                <option value="">—</option>
                {tiendas.filter((x) => x.id !== moviendo.id && x.active).map((x) => <option key={x.id} value={x.id}>{x.name} · {x.municipalityName}</option>)}
              </select>
            </Field>
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setMoviendo(null)}>{tx("st.cancel")}</button>
              <button className="btn btn-primary" disabled={!destino || ocupado} onClick={() => void mover()}>{tx("st.moveConfirm")}</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!borrando} title={tx("st.deleteTitle")} onClose={() => setBorrando(null)}>
        {borrando && (
          <div className="space-y-3 text-sm">
            <p className="text-slate-600">{tx("st.deleteText", { tienda: borrando.name })}</p>
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setBorrando(null)}>{tx("st.cancel")}</button>
              <button className="btn btn-primary !bg-red-600" disabled={ocupado} onClick={() => void eliminar()}>{tx("st.delete")}</button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
