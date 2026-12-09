"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { usePreferences } from "@/components/site/Preferences";
import Icon from "@/components/brand/Icon";
import type { EstadoCripto } from "@/lib/cripto-server";
import type { OpcionCripto, RedId, TokenId } from "@/lib/cripto";

// Panel de pago en USDT/USDC: el comprador elige red y token, ve la wallet, el
// QR y el importe exacto, y la página consulta la blockchain sola hasta que
// llega el pago. También puede pegar el hash de la transacción.

const CADA_MS = 20_000;
const MAX_INTENTOS = 90; // unos 30 minutos con la página abierta

export default function PagoCripto({ orderId, token, opciones, inicial, qrInicial }: {
  orderId: string;
  token?: string;
  opciones: OpcionCripto[];
  inicial: EstadoCripto | null;
  qrInicial: string | null;
}) {
  const { t } = usePreferences();
  const router = useRouter();
  const [estado, setEstado] = useState<EstadoCripto | null>(inicial);
  const [qr, setQr] = useState<string | null>(qrInicial);
  const [cambiando, setCambiando] = useState(!inicial);
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [tx, setTx] = useState("");
  const [copiado, setCopiado] = useState("");
  const [intentos, setIntentos] = useState(0);
  const ocupado = useRef(false);

  const elegir = async (red: RedId, tk: TokenId) => {
    setCargando(true); setAviso("");
    const r = await fetch("/api/payments/cripto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, t: token, red, token: tk }) });
    const j = await r.json().catch(() => ({}));
    setCargando(false);
    if (!r.ok) { setAviso(j.error ?? t("cripto.error")); return; }
    setEstado(j.estado); setQr(j.qr); setCambiando(false); setIntentos(0);
  };

  const comprobar = useCallback(async (hash?: string, aMano = false) => {
    if (ocupado.current) return;
    ocupado.current = true;
    try {
      const r = await fetch("/api/payments/cripto/comprobar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, t: token, tx: hash }) });
      const j = await r.json().catch(() => ({}));
      if (j.ok) { setEstado(j.estado); router.refresh(); return; }
      if (hash || aMano || j.motivo !== "no-encontrado") setAviso(j.motivo ? t(`cripto.motivo.${j.motivo}`) : (j.error ?? t("cripto.error")));
    } finally { ocupado.current = false; }
  }, [orderId, token, router, t]);

  useEffect(() => {
    if (!estado || estado.estado !== "PENDING" || cambiando || intentos >= MAX_INTENTOS) return;
    const id = setTimeout(() => { setIntentos((n) => n + 1); comprobar(); }, CADA_MS);
    return () => clearTimeout(id);
  }, [estado, cambiando, intentos, comprobar]);

  const copiar = async (que: string, valor: string) => {
    try { await navigator.clipboard.writeText(valor); setCopiado(que); setTimeout(() => setCopiado(""), 1500); } catch { /* sin portapapeles */ }
  };

  const opcion = estado ? opciones.find((o) => o.red === estado.red) : null;

  if (estado && estado.estado !== "PENDING") {
    return (
      <div className="card border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
        <p className="flex items-center gap-2 font-semibold"><Icon name="check" size={16} /> {t(estado.estado === "LATE" ? "cripto.tarde" : "cripto.recibido")}</p>
        {estado.explorador && <a href={estado.explorador} target="_blank" rel="noreferrer" className="mt-2 inline-block break-all underline">{t("cripto.verTx")}</a>}
      </div>
    );
  }

  return (
    <div className="card p-5 text-sm">
      <h2 className="flex items-center gap-2 font-display text-sm font-bold text-navy"><Icon name="crypto" size={16} /> {t("cripto.titulo")}</h2>

      {cambiando || !estado ? (
        <>
          <p className="mt-2 text-slate-600">{t("cripto.eligeRed")}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {opciones.flatMap((o) => o.tokens.map((tk) => (
              <button key={`${o.red}-${tk}`} type="button" disabled={cargando} onClick={() => elegir(o.red, tk)}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-left hover:border-[color:var(--color-action)] disabled:opacity-60">
                <span><b className="text-navy">{tk}</b> <span className="text-slate-500">· {o.estandar}</span></span>
                <span className="text-xs text-slate-400">{o.nombre}</span>
              </button>
            )))}
          </div>
          {estado && <button type="button" className="mt-3 text-xs underline text-slate-500" onClick={() => setCambiando(false)}>{t("cripto.volver")}</button>}
        </>
      ) : (
        <>
          <div className="mt-3 grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
            {qr && <div className="mx-auto w-44 rounded-xl border border-slate-200 bg-white p-2 [&_svg]:h-auto [&_svg]:w-full" aria-label={t("cripto.qr")} dangerouslySetInnerHTML={{ __html: qr }} />}
            <dl className="space-y-3">
              <div>
                <dt className="text-xs text-slate-500">{t("cripto.importe")}</dt>
                <dd className="flex flex-wrap items-center gap-2">
                  <b className="font-display text-xl text-navy">{estado.importe} {estado.token}</b>
                  <button type="button" className="btn btn-ghost px-2 py-1 text-xs" onClick={() => copiar("importe", estado.importe)}>{copiado === "importe" ? t("cripto.copiado") : t("cripto.copiar")}</button>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{t("cripto.red")}</dt>
                <dd className="font-semibold text-navy">{opcion?.estandar ?? estado.red} · {opcion?.nombre ?? ""}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{t("cripto.direccion")}</dt>
                <dd className="flex flex-wrap items-center gap-2">
                  <code className="break-all rounded bg-slate-50 px-2 py-1 text-xs">{estado.direccion}</code>
                  <button type="button" className="btn btn-ghost px-2 py-1 text-xs" onClick={() => copiar("dir", estado.direccion)}>{copiado === "dir" ? t("cripto.copiado") : t("cripto.copiar")}</button>
                </dd>
              </div>
            </dl>
          </div>

          <ul className="mt-4 list-disc space-y-1 rounded-xl bg-amber-50 py-3 pl-8 pr-4 text-amber-900">
            <li>{t("cripto.aviso.exacto")}</li>
            <li>{t("cripto.aviso.red").replace("{red}", opcion?.estandar ?? estado.red)}</li>
            <li>{t("cripto.aviso.comision")}</li>
          </ul>

          <p className="mt-4 flex items-center gap-2 text-slate-600">
            {intentos < MAX_INTENTOS ? <><span className="inline-block h-2 w-2 animate-pulse rounded-full bg-[color:var(--color-action)]" /> {t("cripto.esperando")}</> : t("cripto.pausa")}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => { setIntentos(0); setAviso(""); comprobar(undefined, true); }}>{t("cripto.yaPague")}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setCambiando(true)}>{t("cripto.cambiarRed")}</button>
          </div>

          <details className="mt-4">
            <summary className="cursor-pointer text-slate-600">{t("cripto.tx.titulo")}</summary>
            <p className="mt-2 text-xs text-slate-500">{t("cripto.tx.ayuda")}</p>
            <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (tx.trim()) { setAviso(""); comprobar(tx.trim()); } }}>
              <input value={tx} onChange={(e) => setTx(e.target.value)} placeholder={t("cripto.tx.placeholder")} className="input min-w-0 flex-1 font-mono text-xs" maxLength={100} />
              <button type="submit" className="btn btn-ghost">{t("cripto.tx.comprobar")}</button>
            </form>
          </details>
        </>
      )}
      {aviso && <p className="mt-3 text-sm text-red-600">{aviso}</p>}
    </div>
  );
}
