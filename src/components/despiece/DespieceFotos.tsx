"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";
import { usd as money } from "@/lib/dinero";
import { waHref } from "@/lib/site";
import type { FotoDespiece, PuntoFoto } from "@/lib/kvitova-media";

export type PiezaCatalogo = { slug: string; name: string; priceUsd: number; stock: number };
type Modulo = { desde: number; hasta: number; nombre: { es: string; en: string } };

type Props = {
  fotos: FotoDespiece[];
  /** Repuestos del catálogo por SKU, para enlazar cada punto con su ficha. */
  piezas: Record<string, PiezaCatalogo>;
  /** Cortes de la foto lateral para la vista separada. */
  modulos?: Modulo[];
};

// Despiece sobre las fotos reales del vehículo: una pestaña por foto, puntos
// numerados sobre cada pieza y, en la foto lateral, una vista separada en la
// que los módulos del triciclo se apartan entre sí.
export default function DespieceFotos({ fotos, piezas, modulos }: Props) {
  const { t, lang } = usePreferences();
  const l = (x: { es: string; en: string }) => (lang === "en" ? x.en : x.es);
  const [actual, setActual] = useState(0);
  const [punto, setPunto] = useState<number | null>(null);
  const [separado, setSeparado] = useState(false);
  const foto = fotos[actual];
  const sel: PuntoFoto | null = punto != null ? foto.puntos[punto] ?? null : null;
  const pieza = sel?.sku ? piezas[sel.sku] : undefined;
  const conModulos = foto.id === "lateral" && !!modulos?.length;
  const verSeparado = conModulos && separado;
  const vertical = foto.alto > foto.ancho;

  const ficha = useRef<HTMLElement>(null);
  // En el móvil la ficha queda debajo de la foto: se trae a la vista al elegir.
  const elegir = (i: number | null) => {
    setPunto(i);
    if (i != null && window.innerWidth < 1024) setTimeout(() => ficha.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
  };
  // Enlace directo con ?pieza=REF: abre la foto donde sale esa pieza y la marca.
  useEffect(() => {
    const sku = new URLSearchParams(window.location.search).get("pieza");
    if (!sku) return;
    const f = fotos.findIndex((x) => x.puntos.some((p) => p.sku === sku));
    if (f < 0) return;
    setActual(f);
    setPunto(fotos[f].puntos.findIndex((p) => p.sku === sku));
  }, [fotos]);
  const cambiarFoto = (i: number) => { setActual(i); setPunto(null); setSeparado(false); };

  return (
    <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-8">
        <div className="adm-panel overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
            <div className="flex flex-wrap gap-1" role="tablist" aria-label={t("parts.photosTitle")}>
              {fotos.map((f, i) => (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={i === actual}
                  onClick={() => cambiarFoto(i)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${i === actual ? "bg-[color:var(--color-navy)] text-white" : "text-slate-600 hover:bg-slate-100 hover:text-navy"}`}
                >
                  {l(f.titulo)}
                </button>
              ))}
            </div>
            {conModulos && (
              <button onClick={() => { setSeparado((s) => !s); setPunto(null); }} aria-pressed={separado} className="btn btn-ghost btn-xs">
                <Icon name={separado ? "layers" : "grid"} size={13} /> {t(separado ? "parts.photosJoin" : "parts.photosSplit")}
              </button>
            )}
          </div>

          <div className={`relative flex justify-center bg-white ${verSeparado ? "px-2 py-8 sm:px-6" : ""}`}>
            <div
              className={`relative ${vertical ? "w-full max-w-[26rem]" : "w-full"} transition-transform duration-500 ${verSeparado ? "scale-[0.86]" : ""}`}
              style={{ aspectRatio: `${foto.ancho} / ${foto.alto}` }}
            >
              {verSeparado ? (
                modulos!.map((m, i) => {
                  const ancho = m.hasta - m.desde;
                  const mover = (i - (modulos!.length - 1) / 2) * 7;
                  return (
                    <div
                      key={m.nombre.es}
                      className="absolute inset-y-0 overflow-hidden border-x border-dashed border-slate-200 transition-transform duration-500 ease-out"
                      style={{ left: `${m.desde}%`, width: `${ancho}%`, transform: `translate(${mover}%, ${i % 2 ? -4 : 3}%)` }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={foto.src} alt="" aria-hidden draggable={false}
                        className="absolute inset-y-0 h-full max-w-none select-none"
                        style={{ width: `${(100 / ancho) * 100}%`, left: `-${(m.desde / ancho) * 100}%` }}
                      />
                      <span className="absolute inset-x-1 top-1 rounded bg-[color:var(--color-navy)]/90 px-1.5 py-1 text-center text-[10px] font-bold leading-tight text-white sm:text-xs">
                        {i + 1}. {l(m.nombre)}
                      </span>
                    </div>
                  );
                })
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={foto.src}
                    alt={t("parts.photosAlt").replace("{view}", l(foto.titulo))}
                    width={foto.ancho} height={foto.alto} loading="lazy" decoding="async" draggable={false}
                    className="h-full w-full select-none object-cover"
                  />
                  {foto.puntos.map((p, i) => {
                    const on = punto === i;
                    return (
                      <button
                        key={`${foto.id}-${i}`}
                        onClick={() => elegir(on ? null : i)}
                        aria-pressed={on}
                        aria-label={`${i + 1}. ${l(p.nombre)}`}
                        style={{ left: `${p.x}%`, top: `${p.y}%` }}
                        className={`absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 text-[11px] font-bold shadow-md transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[color:var(--color-action)]/40 sm:h-8 sm:w-8 sm:text-xs ${
                          on
                            ? "z-20 scale-110 border-white bg-[color:var(--color-emphasis)] text-white"
                            : "z-10 border-white bg-[color:var(--color-navy)] text-white hover:bg-[color:var(--color-action)]"
                        }`}
                      >
                        {i + 1}
                        {!on && <span aria-hidden className="absolute inset-0 -z-10 animate-ping rounded-full bg-white/40 [animation-duration:2.4s]" />}
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
          <Icon name="info" size={12} /> {verSeparado ? t("parts.photosSplitNote") : t("parts.photosHint")}
        </p>
      </div>

      <aside ref={ficha} className="scroll-mt-28 lg:col-span-4">
        <div className="adm-panel">
          <div className="border-b border-slate-100 px-3 py-2">
            <h3 className="font-mono text-[11px] uppercase tracking-widest text-slate-400">{t("parts.cardTitle")}</h3>
          </div>
          {sel ? (
            <div className="p-4">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[color:var(--color-emphasis)] text-sm font-bold text-white">{(punto ?? 0) + 1}</span>
              <h4 className="mt-2 font-display text-lg font-extrabold leading-tight text-navy">{l(sel.nombre)}</h4>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{l(sel.nota)}</p>
              {pieza ? (
                <div className="mt-3 rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-500">{pieza.name}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">{t("parts.ref")} {sel.sku}</p>
                  <p className="mt-1 font-display text-xl font-extrabold text-navy">{money(pieza.priceUsd)} <span className="text-[10px] font-bold text-slate-400">USD</span></p>
                  <Link href={`/producto/${pieza.slug}`} className="btn btn-primary mt-2 w-full justify-center">
                    {t("parts.photosView")} <Icon name="arrowRight" size={13} />
                  </Link>
                </div>
              ) : (
                <div className="mt-3 rounded-lg bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">{t("parts.photosNoSku")}</p>
                  <a href={waHref(`Hola, me interesa la pieza "${l(sel.nombre)}" del triciclo Kvitova.`)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-xs mt-2">
                    <Icon name="whatsapp" size={13} /> {t("parts.photosAsk")}
                  </a>
                </div>
              )}
            </div>
          ) : (
            <p className="px-4 py-8 text-center text-sm text-slate-500">{t("parts.photosPick")}</p>
          )}
          <ol className="border-t border-slate-100 px-3 py-2 text-xs">
            {foto.puntos.map((p, i) => (
              <li key={i}>
                <button
                  onClick={() => { setSeparado(false); elegir(i); }}
                  className={`flex w-full items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-slate-50 ${punto === i ? "font-bold text-navy" : "text-slate-600"}`}
                >
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-[color:var(--color-navy)] text-[10px] font-bold text-navy">{i + 1}</span>
                  {l(p.nombre)}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
