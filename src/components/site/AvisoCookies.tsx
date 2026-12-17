"use client";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";
import {
  alAbrirAjustes, guardarConsentimiento, leerConsentimiento, NADA, TODO, type Preferencias,
} from "@/lib/consentimiento";

type Categoria = { clave: keyof Preferencias; titulo: string; texto: string };

function Interruptor({ activo, fijo, onChange, etiqueta }: { activo: boolean; fijo?: boolean; onChange?: (v: boolean) => void; etiqueta: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={fijo}
      onClick={() => onChange?.(!activo)}
      className="cookie-switch"
    >
      <span className="cookie-switch-bola" />
    </button>
  );
}

/**
 * Aviso de cookies. Sale en la primera visita y no deja cargar nada opcional
 * (analítica, mapas de Google) hasta que la persona decide. Rechazar es tan
 * fácil como aceptar: un botón al mismo nivel. Se puede reabrir desde el pie.
 */
export default function AvisoCookies() {
  const { t } = usePreferences();
  const titulo = useId();
  const [abierto, setAbierto] = useState(false);
  const [detalle, setDetalle] = useState(false);
  const [prefs, setPrefs] = useState<Preferencias>(NADA);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const actual = leerConsentimiento();
    if (!actual) setAbierto(true);
    return alAbrirAjustes(() => {
      const c = leerConsentimiento();
      setPrefs(c ? { analitica: c.analitica, mapas: c.mapas } : NADA);
      setDetalle(true);
      setAbierto(true);
    });
  }, []);

  useEffect(() => {
    if (abierto) caja.current?.focus();
  }, [abierto, detalle]);

  const decidir = (p: Preferencias) => {
    guardarConsentimiento(p);
    setAbierto(false);
    setDetalle(false);
  };

  if (!abierto) return null;

  const categorias: Categoria[] = [
    { clave: "analitica", titulo: t("cookies.analyticsTitle"), texto: t("cookies.analyticsText") },
    { clave: "mapas", titulo: t("cookies.mapsTitle"), texto: t("cookies.mapsText") },
  ];

  return createPortal(
    <div
      className="aviso-cookies fixed inset-x-3 bottom-3 z-[70] sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[min(30rem,calc(100vw-3rem))] print:hidden"
      role="dialog"
      aria-modal="false"
      aria-labelledby={titulo}
    >
      <div ref={caja} tabIndex={-1} className="ventana aviso-cookies-caja max-h-[calc(100dvh-1.5rem)] overflow-y-auto p-5 outline-none sm:p-6">
        <div className="flex items-start gap-3">
          <span className="aviso-cookies-icono" aria-hidden><Icon name="shield" size={20} /></span>
          <div className="min-w-0">
            <h2 id={titulo} className="font-display text-lg font-extrabold uppercase leading-tight text-navy">{t("cookies.title")}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {t("cookies.text")}{" "}
              <Link href="/politicas/privacidad" className="font-semibold text-[color:var(--color-action-deep)] underline underline-offset-2">{t("cookies.policy")}</Link>
            </p>
          </div>
        </div>

        {detalle && (
          <ul className="mt-4 space-y-2.5">
            <li className="aviso-cookies-cat">
              <div className="min-w-0">
                <p className="text-sm font-bold text-navy">{t("cookies.neededTitle")}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{t("cookies.neededText")}</p>
              </div>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <Interruptor activo fijo etiqueta={t("cookies.neededTitle")} />
                <span className="text-[10px] font-bold uppercase text-slate-500">{t("cookies.always")}</span>
              </span>
            </li>
            {categorias.map((c) => (
              <li key={c.clave} className="aviso-cookies-cat">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-navy">{c.titulo}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{c.texto}</p>
                </div>
                <Interruptor
                  activo={prefs[c.clave]}
                  etiqueta={c.titulo}
                  onChange={(v) => setPrefs((p) => ({ ...p, [c.clave]: v }))}
                />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-ghost min-h-11 flex-1" onClick={() => decidir(NADA)}>{t("cookies.reject")}</button>
          {detalle ? (
            <button type="button" className="btn btn-ghost min-h-11 flex-1" onClick={() => decidir(prefs)}>{t("cookies.save")}</button>
          ) : (
            <button type="button" className="btn btn-ghost min-h-11 flex-1" onClick={() => setDetalle(true)}>{t("cookies.settings")}</button>
          )}
          <button type="button" className="btn btn-primary min-h-11 w-full sm:w-auto sm:flex-1" onClick={() => decidir(TODO)}>{t("cookies.accept")}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
