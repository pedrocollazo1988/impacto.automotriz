"use client";
import { usd } from "@/lib/dinero";
import { useEffect, useState } from "react";
import { usePreferences } from "@/components/site/Preferences";
import { descripcionEntrega, nombreEntrega } from "@/lib/datos-i18n";
import Icon from "@/components/brand/Icon";
import { ubicacion } from "@/lib/ubicacion";
import { useZona } from "@/components/zona/ZonaProvider";

type Opt = { id: number; name: string };
type Quote = {
  methodId: number; code: string; name: string; nameEn?: string | null; kind: string; description?: string | null; descriptionEn?: string | null; available: boolean; reason?: string;
  feeUsd: number; etaMinDays: number; etaMaxDays: number; requiresAddress: boolean;
  slots: { id: number; label: string }[];
  pickupPoints: { id: number; name: string; address: string; hours: string | null }[];
  /** Tiendas donde recoger (si hay tiendas creadas); las de la zona van primero. */
  stores?: { id: number; name: string; address: string; municipality: string; province: string; hours: string | null; phone: string | null; cercana: boolean }[];
};
export type DeliveryChoice = {
  municipalityId: number; methodId: number; address?: string; reference?: string; recipientName: string; recipientPhone: string;
  recipientCi?: string; isGift: boolean; slotId?: number; scheduledDate?: string; pickupPointId?: number; storeId?: number;
};

// Selector de entrega para el checkout: provincia → municipio → métodos disponibles → datos.
// onChange recibe la elección (null si está incompleta) y el costo de envío a mostrar.
// El costo final lo recalcula el servidor con buildOrderDelivery().
export default function DeliverySelector({ subtotalUsd, onChange }: { subtotalUsd: number; onChange: (c: DeliveryChoice | null, feeUsd: number, methodName?: string) => void }) {
  const { t, lang } = usePreferences();
  const { zona } = useZona();
  const [provs, setProvs] = useState<Opt[]>([]); const [muns, setMuns] = useState<Opt[]>([]); const [quotes, setQuotes] = useState<Quote[]>([]);
  // La zona elegida en la cabecera sirve de punto de partida (se puede cambiar).
  const [prov, setProv] = useState(zona ? String(zona.provinceId) : ""); const [mun, setMun] = useState(""); const [methodId, setMethodId] = useState<number>();
  const [f, setF] = useState({ address: "", reference: "", recipientName: "", recipientPhone: "", recipientCi: "", isGift: false, slotId: "", scheduledDate: "", pickupPointId: "", storeId: "" });
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => { fetch("/api/geo").then((r) => r.json()).then(setProvs); }, []);
  useEffect(() => {
    setMun(""); setMuns([]); setQuotes([]); setMethodId(undefined);
    if (prov) fetch(`/api/geo?provinceId=${encodeURIComponent(prov)}`).then((r) => r.json()).then((d: Opt[]) => {
      setMuns(d);
      if (zona && String(zona.provinceId) === prov && d.some((m) => m.id === zona.municipalityId)) setMun(String(zona.municipalityId));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prov]);
  useEffect(() => {
    setMethodId(undefined); setQuotes([]);
    if (!mun) return;
    fetch("/api/shipping/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ municipalityId: Number(mun), subtotalUsd }) })
      .then((r) => r.json()).then(setQuotes);
  }, [mun, subtotalUsd]);

  const q = quotes.find((x) => x.methodId === methodId);
  const tiendas = q?.kind === "STORE_PICKUP" ? q.stores ?? [] : [];
  // Recogida en tienda: se propone la de la zona del cliente.
  useEffect(() => {
    if (tiendas.length && !tiendas.some((x) => String(x.id) === f.storeId)) set("storeId", String((tiendas.find((x) => x.cercana) ?? tiendas[0]).id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.methodId, tiendas.length]);
  const faltaRecogida = q?.kind === "STORE_PICKUP" && (tiendas.length ? !f.storeId : !f.pickupPointId);
  const faltas = q ? [
    !f.recipientName.trim() ? t("delivery.missingName") : "",
    !f.recipientPhone.trim() ? t("delivery.missingPhone") : "",
    q.requiresAddress && !f.address.trim() ? t("delivery.missingAddress") : "",
    faltaRecogida ? t(tiendas.length ? "delivery.missingStore" : "delivery.missingPickup") : "",
  ].filter(Boolean) : [];
  useEffect(() => {
    const ok = q && f.recipientName.trim().length > 1 && f.recipientPhone.trim().length > 5 &&
      (!q.requiresAddress || f.address.trim()) && !faltaRecogida;
    onChange(ok ? {
      municipalityId: Number(mun), methodId: q!.methodId, address: f.address || undefined, reference: f.reference || undefined,
      recipientName: f.recipientName, recipientPhone: f.recipientPhone, recipientCi: f.recipientCi || undefined, isGift: f.isGift,
      slotId: f.slotId ? Number(f.slotId) : undefined, scheduledDate: f.scheduledDate || undefined, pickupPointId: !tiendas.length && f.pickupPointId ? Number(f.pickupPointId) : undefined,
      storeId: tiendas.length && f.storeId ? Number(f.storeId) : undefined,
    } : null, q?.feeUsd ?? 0, q ? nombreEntrega(q, lang) : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, f, mun, lang]);

  const input = "input";
  return (
    <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <select className={input} value={prov} onChange={(e) => setProv(e.target.value)}><option value="">{t("delivery.province")}</option>{provs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select className={input} value={mun} onChange={(e) => setMun(e.target.value)} disabled={!muns.length}><option value="">{t("delivery.municipality")}</option>{muns.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
      </div>

      {quotes.map((x) => (
        <label key={x.methodId} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${x.available ? "border-slate-200 hover:border-slate-300" : "opacity-50"} ${methodId === x.methodId ? "border-[color:var(--color-action)] ring-2 ring-[color:var(--color-action)]/25 bg-[color:var(--color-action)]/5" : ""}`}>
          <input type="radio" name="m" disabled={!x.available} checked={methodId === x.methodId} onChange={() => setMethodId(x.methodId)} />
          <span className="flex-1"><b>{nombreEntrega(x, lang)}</b><br /><small className="text-slate-500">{x.available ? `${x.etaMinDays}–${x.etaMaxDays} ${t("delivery.days")}` : x.reason}</small>{descripcionEntrega(x, lang) && <small className="mt-0.5 block text-slate-400">{descripcionEntrega(x, lang)}</small>}</span>
          {x.available && <b>{x.feeUsd === 0 ? t("delivery.free") : `${usd(x.feeUsd)} USD`}</b>}
        </label>
      ))}

      {q && (
        <div className="space-y-3">
          {tiendas.length > 0 && (
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-semibold text-slate-700">{t("delivery.chooseStore")}</legend>
              {tiendas.map((x) => (
                <label key={x.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm transition ${f.storeId === String(x.id) ? "border-[color:var(--color-action)] bg-[color:var(--color-action)]/5 ring-2 ring-[color:var(--color-action)]/25" : "border-slate-200 hover:border-slate-300"}`}>
                  <input type="radio" name="tienda" className="mt-1" checked={f.storeId === String(x.id)} onChange={() => set("storeId", String(x.id))} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5 font-semibold text-navy">{x.name}{x.cercana && <span className="rounded-full bg-[color:var(--color-emphasis)] px-1.5 py-px text-[10px] font-extrabold uppercase text-[#061a3d]">{t("stores.yourZone")}</span>}</span>
                    <span className="block text-xs text-slate-500">{x.address} · {x.municipality}, {x.province}</span>
                    {x.hours && <span className="block text-xs text-slate-400">{x.hours}</span>}
                  </span>
                </label>
              ))}
              <p className="flex items-start gap-1.5 text-xs text-slate-500"><Icon name="info" size={13} className="mt-0.5 shrink-0" /> {t("delivery.storeNote")}</p>
              {(() => {
                const sel = tiendas.find((x) => String(x.id) === f.storeId);
                return sel ? (
                  <a href={ubicacion(sel.address).verMapa} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--color-action)] link-underline">
                    <Icon name="pin" size={15} /> {t("delivery.viewMap")}
                  </a>
                ) : null;
              })()}
            </fieldset>
          )}
          {q.kind === "STORE_PICKUP" && !tiendas.length && (
            <select className={input} value={f.pickupPointId} onChange={(e) => set("pickupPointId", e.target.value)}>
              <option value="">{t("delivery.pickup")}</option>{q.pickupPoints.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.address}{p.hours ? ` (${p.hours})` : ""}</option>)}
            </select>)}
          {q.kind === "STORE_PICKUP" && !tiendas.length && (() => {
            const punto = q.pickupPoints.find((p) => String(p.id) === f.pickupPointId);
            return punto ? (
              <a href={ubicacion(punto.address).verMapa} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[color:var(--color-action)] link-underline">
                <Icon name="pin" size={15} /> {t("delivery.viewMap")}
              </a>
            ) : null;
          })()}
          {q.requiresAddress && (<><input className={input} placeholder={t("delivery.address")} value={f.address} onChange={(e) => set("address", e.target.value)} />
            <input className={input} placeholder={t("delivery.reference")} value={f.reference} onChange={(e) => set("reference", e.target.value)} /></>)}
          {q.slots.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="date" className={input} value={f.scheduledDate} onChange={(e) => set("scheduledDate", e.target.value)} />
              <select className={input} value={f.slotId} onChange={(e) => set("slotId", e.target.value)}><option value="">{t("delivery.slot")}</option>{q.slots.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
            </div>)}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isGift} onChange={(e) => set("isGift", e.target.checked)} /> {t("delivery.gift")}</label>
          <div className="grid gap-3 sm:grid-cols-3">
            <input className={input} placeholder={t("delivery.recipient")} value={f.recipientName} onChange={(e) => set("recipientName", e.target.value)} />
            <input className={input} placeholder={t("delivery.phone")} value={f.recipientPhone} onChange={(e) => set("recipientPhone", e.target.value)} />
            <input className={input} placeholder={t("delivery.ci")} value={f.recipientCi} onChange={(e) => set("recipientCi", e.target.value)} />
          </div>
                  </div>)}
          {q && faltas.length > 0 && (
            <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {t("delivery.missing").replace("{list}", faltas.join(", "))}
            </p>
          )}
    </section>
  );
}
