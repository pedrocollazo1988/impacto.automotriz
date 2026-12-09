"use client";
import { useEffect, useState } from "react";
import { usePreferences } from "@/components/site/Preferences";
import { nombreEntrega } from "@/lib/datos-i18n";
import { usd } from "@/lib/dinero";
import Icon from "@/components/brand/Icon";

type Opt = { id: number; name: string };
type Quote = { methodId: number; code: string; name: string; nameEn?: string | null; available: boolean; feeUsd: number; etaMinDays: number; etaMaxDays: number };

const CLAVE = "entrega-municipio";

/**
 * En la ficha: el cliente elige provincia y municipio y ve al momento cómo le
 * llega, cuánto cuesta y en cuántos días, sin tener que ir hasta el pago para
 * saberlo. Recuerda el municipio para las demás fichas.
 */
export default function EntregaEstimada({ precioUsd }: { precioUsd: number }) {
  const { t, lang } = usePreferences();
  const [provs, setProvs] = useState<Opt[]>([]);
  const [muns, setMuns] = useState<Opt[]>([]);
  const [prov, setProv] = useState("");
  const [mun, setMun] = useState("");
  const [quotes, setQuotes] = useState<Quote[] | null>(null);

  useEffect(() => {
    fetch("/api/geo").then((r) => r.json()).then(setProvs).catch(() => {});
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as { prov: string; mun: string } | null;
      if (g?.prov) { setProv(g.prov); setMun(g.mun); }
    } catch { /* sin memoria */ }
  }, []);

  useEffect(() => {
    setMuns([]);
    if (prov) fetch(`/api/geo?provinceId=${prov}`).then((r) => r.json()).then(setMuns).catch(() => {});
  }, [prov]);

  useEffect(() => {
    setQuotes(null);
    if (!mun) return;
    try { localStorage.setItem(CLAVE, JSON.stringify({ prov, mun })); } catch { /* lleno o bloqueado */ }
    fetch("/api/shipping/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ municipalityId: Number(mun), subtotalUsd: precioUsd }) })
      .then((r) => r.json()).then((q: Quote[]) => setQuotes(q.filter((x) => x.available))).catch(() => setQuotes([]));
  }, [mun, prov, precioUsd]);

  return (
    <div className="card p-4">
      <h3 className="flex items-center gap-2 font-display text-sm font-bold text-navy"><Icon name="truck" size={16} /> {t("pdp.shipTitle")}</h3>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <select className="input" aria-label={t("delivery.province")} value={prov} onChange={(e) => { setProv(e.target.value); setMun(""); }}>
          <option value="">{t("delivery.province")}</option>{provs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="input" aria-label={t("delivery.municipality")} value={mun} onChange={(e) => setMun(e.target.value)} disabled={!muns.length}>
          <option value="">{t("delivery.municipality")}</option>{muns.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>
      {quotes && (
        quotes.length ? (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {quotes.map((x) => (
              <li key={x.methodId} className="flex items-center justify-between gap-3 py-2">
                <span><b className="text-slate-700">{nombreEntrega(x, lang)}</b> <span className="text-slate-500">· {x.etaMinDays === x.etaMaxDays ? x.etaMinDays : `${x.etaMinDays}–${x.etaMaxDays}`} {t("delivery.days")}</span></span>
                <b className="text-navy">{x.feeUsd === 0 ? t("delivery.free") : `${usd(x.feeUsd)} USD`}</b>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm text-slate-500">{t("pdp.shipNone")}</p>
      )}
    </div>
  );
}
