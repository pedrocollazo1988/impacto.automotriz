"use client";
import { useCallback, useEffect, useState } from "react";
import { Field, Panel, PanelPad, inputCls } from "@/components/admin/ui";
import { useAdmT } from "@/components/admin/useAdmT";

type Estado = {
  year: number; prefix: string; digits: number; next: number; lastUsed: number;
  lastCode: string | null; lastAt: string | null; preview: string; updatedAt: string; updatedBy: string;
};

const limpiar = (p: string) => p.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
const codigo = (year: number, n: number, prefix: string, digits: number) => `${prefix}${year}-${String(n).padStart(digits, "0")}`;

/** Tarjeta de Ajustes: numeración de pedidos por año (2026-0001…). */
export default function NumeracionPedidos({ editable }: { editable: boolean }) {
  const { tx, lang } = useAdmT();
  const [e, setE] = useState<Estado | null>(null);
  const [f, setF] = useState({ prefix: "", digits: 4, next: "1" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    const r = await fetch("/api/admin/numeracion");
    if (!r.ok) return;
    const j: Estado = await r.json();
    setE(j);
    setF({ prefix: j.prefix, digits: j.digits, next: String(j.next) });
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  if (!e) return null;
  const next = Number(f.next);
  const valido = Number.isInteger(next) && next > e.lastUsed;
  const cambiado = f.prefix !== e.prefix || f.digits !== e.digits || next !== e.next;

  async function guardar() {
    setGuardando(true); setMsg(null);
    const r = await fetch("/api/admin/numeracion", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefix: f.prefix, digits: f.digits, next }),
    });
    const j = await r.json().catch(() => ({}));
    setGuardando(false);
    if (!r.ok) return setMsg({ ok: false, text: j.error ?? tx("num.err") });
    setE(j); setF({ prefix: j.prefix, digits: j.digits, next: String(j.next) });
    setMsg({ ok: true, text: tx("num.saved") });
  }

  const fecha = e.lastAt ? new Date(e.lastAt).toLocaleString(lang === "en" ? "en-US" : "es-ES", { timeZone: "America/Havana", dateStyle: "medium", timeStyle: "short" }) : null;

  return (
    <Panel className="mb-6">
      <PanelPad>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="text-base font-bold text-slate-800">{tx("num.title")}</h2>
            <p className="mt-1 text-sm text-slate-500">{tx("num.help", { year: e.year })}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-right">
            <p className="text-xs font-semibold text-slate-500">{tx("num.nextLabel")}</p>
            <p className="font-mono text-xl font-bold text-navy">#{valido ? codigo(e.year, next, f.prefix, f.digits) : "—"}</p>
          </div>
        </div>

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-slate-500">{tx("num.year")}</dt><dd className="font-semibold">{e.year}</dd></div>
          <div><dt className="text-xs text-slate-500">{tx("num.last")}</dt><dd className="font-semibold">{e.lastCode ? `#${e.lastCode}${fecha ? ` · ${fecha}` : ""}` : tx("num.none")}</dd></div>
          <div><dt className="text-xs text-slate-500">{tx("num.changed")}</dt><dd className="font-semibold">{e.updatedBy || "—"}</dd></div>
        </dl>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field label={tx("num.prefix")} hint={tx("num.prefixHint")}>
            <input className={inputCls} value={f.prefix} disabled={!editable} placeholder="IA-" onChange={(ev) => setF({ ...f, prefix: limpiar(ev.target.value) })} />
          </Field>
          <Field label={tx("num.digits")} hint={tx("num.digitsHint")}>
            <select className={inputCls} value={f.digits} disabled={!editable} onChange={(ev) => setF({ ...f, digits: Number(ev.target.value) })}>
              {[3, 4, 5, 6].map((d) => <option key={d} value={d}>{d} · {codigo(e.year, 1, f.prefix, d)}</option>)}
            </select>
          </Field>
          <Field label={tx("num.next")} hint={tx("num.nextHint", { min: e.lastUsed + 1 })}>
            <input className={inputCls} type="number" min={e.lastUsed + 1} step={1} value={f.next} disabled={!editable} onChange={(ev) => setF({ ...f, next: ev.target.value })} />
          </Field>
        </div>

        {editable ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button className="btn btn-primary btn-sm" disabled={!cambiado || !valido || guardando} onClick={guardar}>{tx("num.save")}</button>
            {!valido && <span className="text-xs text-red-600">{tx("num.tooLow", { min: e.lastUsed + 1 })}</span>}
            {msg && <span className={`text-xs ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.text}</span>}
          </div>
        ) : (
          <p className="mt-4 text-xs text-slate-500">{tx("num.readOnly")}</p>
        )}
      </PanelPad>
    </Panel>
  );
}
