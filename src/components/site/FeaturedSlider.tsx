"use client";
import { usd } from "@/lib/dinero";

import Image from "@/components/Foto"; // next/image con URLs cortas
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";

export type SlideProducto = { slug: string; nombre: string; precio: number; antes: number | null; img: string };
export type Slide = { slug: string; nombre: string; descripcion: string; total: number; icono: string; productos: SlideProducto[] };

const INTERVALO = 6000;

/**
 * Carrusel de la portada: una diapositiva por categoría con sus productos
 * destacados. Pasa solo cada 6 s y se detiene al pasar el ratón, al enfocar un
 * control con el teclado, si la pestaña no está visible o si el sistema pide
 * menos movimiento (WCAG 2.2.2). Se puede deslizar con el dedo y usar las
 * flechas del teclado cuando el carrusel tiene el foco.
 */
export default function FeaturedSlider({ slides }: { slides: Slide[] }) {
  const { t } = usePreferences();
  const [i, setI] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [encima, setEncima] = useState(false);
  const [reduce, setReduce] = useState(false);
  const toque = useRef<{ x: number; y: number } | null>(null);
  const n = slides.length;

  const ir = useCallback((k: number) => setI(((k % n) + n) % n), [n]);
  // Las fotos de una diapositiva se pintan cuando está a la vista o es la
  // siguiente/anterior (así ya están cargadas al llegar). El HTML inicial solo
  // lleva las de las dos primeras: el resto eran ~15 KB de srcset que nadie veía
  // y que pagaba cada agente de IA que lee la portada. Los textos y enlaces de
  // todas las diapositivas sí van en el HTML.
  const [vistas, setVistas] = useState<Set<number>>(() => new Set([0, 1, n - 1]));
  useEffect(() => {
    setVistas((v) => (v.has(i) && v.has((i + 1) % n) && v.has((i - 1 + n) % n) ? v : new Set([...v, i, (i + 1) % n, (i - 1 + n) % n])));
  }, [i, n]);

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setReduce(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  const activo = n > 1 && !pausado && !encima && !reduce;
  useEffect(() => {
    if (!activo) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setI((v) => (v + 1) % n);
    }, INTERVALO);
    return () => window.clearInterval(id);
  }, [activo, n, i]);

  if (n === 0) return null;

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); ir(i + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); ir(i - 1); }
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("home.sliderTitle")}
      className="relative overflow-hidden rounded-[1.25rem] bg-[color:var(--color-navy-deep)] text-white shadow-[var(--shadow-lift)] ring-1 ring-white/10"
      onMouseEnter={() => setEncima(true)}
      onMouseLeave={() => setEncima(false)}
      onFocusCapture={() => setEncima(true)}
      onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setEncima(false); }}
      onKeyDown={onKey}
      onTouchStart={(e) => { const p = e.touches[0]; toque.current = { x: p.clientX, y: p.clientY }; }}
      onTouchEnd={(e) => {
        const ini = toque.current; toque.current = null;
        if (!ini) return;
        const p = e.changedTouches[0];
        const dx = p.clientX - ini.x, dy = p.clientY - ini.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) ir(i + (dx < 0 ? 1 : -1));
      }}
    >
      {/* Pestañas de categoría */}
      <div className="relative z-10 flex items-center gap-2 border-b border-white/10 px-3 sm:px-5">
        <div role="tablist" aria-label={t("home.sliderTabs")} className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto py-2.5">
          {slides.map((s, k) => (
            <button
              key={s.slug}
              role="tab"
              type="button"
              id={`slide-tab-${s.slug}`}
              aria-selected={k === i}
              aria-controls={`slide-${s.slug}`}
              tabIndex={k === i ? 0 : -1}
              onClick={() => ir(k)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition sm:text-[13px] ${k === i ? "bg-[#ffffff] text-[#0b2a5b]" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
            >
              {s.nombre}
            </button>
          ))}
        </div>
        {n > 1 && (
          <button
            type="button"
            onClick={() => setPausado((v) => !v)}
            aria-label={pausado ? t("home.sliderPlay") : t("home.sliderPause")}
            title={pausado ? t("home.sliderPlay") : t("home.sliderPause")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/20 text-white/85 transition hover:bg-white/10"
          >
            {pausado ? <Icon name="play" size={16} /> : (
              <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true"><path d="M9 6v12M15 6v12" /></svg>
            )}
          </button>
        )}
      </div>

      {/* Pista de diapositivas */}
      <div className="relative">
        <div className="flex transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)]" style={{ transform: `translateX(-${i * 100}%)` }}>
          {slides.map((s, k) => {
            const [principal, ...resto] = s.productos;
            const visible = k === i;
            const conFotos = vistas.has(k);
            return (
              <div
                key={s.slug}
                id={`slide-${s.slug}`}
                role="tabpanel"
                aria-roledescription="slide"
                aria-labelledby={`slide-tab-${s.slug}`}
                aria-hidden={!visible}
                inert={!visible}
                className="grid w-full shrink-0 grid-cols-1 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
              >
                {/* Texto */}
                <div className="relative flex flex-col justify-center gap-4 px-5 pb-2 pt-6 sm:px-8 md:py-10 lg:px-10">
                  <span className="eyebrow eyebrow-light relative inline-flex items-center gap-2">
                    <Icon name={s.icono} size={14} /> {t("home.sliderEyebrow")} · {s.total} {t("home.products")}
                  </span>
                  <h2 className="relative font-display text-2xl font-extrabold leading-tight sm:text-3xl lg:text-4xl">{s.nombre}</h2>
                  {s.descripcion && <p className="relative line-clamp-2 max-w-md text-sm text-white/75 sm:text-base">{s.descripcion}</p>}
                  {principal && (
                    <p className="relative text-sm text-white/85">
                      <span className="block font-semibold text-white line-clamp-1">{principal.nombre}</span>
                      <span className="mt-1 flex items-baseline gap-2">
                        <span className="font-display text-2xl font-extrabold text-white">{usd(principal.precio)} <span className="text-xs font-bold text-white/70">USD</span></span>
                        {principal.antes && principal.antes > principal.precio && <s className="text-sm text-white/55">{usd(principal.antes)}</s>}
                      </span>
                    </p>
                  )}
                  <div className="relative flex flex-wrap gap-2.5">
                    {principal && (
                      <Link href={`/producto/${principal.slug}`} className="btn btn-emphasis" tabIndex={visible ? 0 : -1}>
                        {t("home.weekCta")} <Icon name="arrowRight" size={16} />
                      </Link>
                    )}
                    <Link href={`/catalogo?categoria=${s.slug}`} className="btn btn-outline-light" tabIndex={visible ? 0 : -1}>
                      {t("home.sliderCta")}
                    </Link>
                  </div>
                </div>

                {/* Vitrina de productos */}
                <div className="grid grid-cols-3 grid-rows-2 gap-2 p-4 pt-2 sm:gap-3 sm:p-6 md:p-6 md:pl-0">
                  {principal && conFotos && (
                    <Link href={`/producto/${principal.slug}`} tabIndex={-1} className="group relative col-span-2 row-span-2 aspect-square overflow-hidden rounded-2xl bg-white md:aspect-auto md:min-h-[300px] lg:min-h-[340px]">
                      <Image src={principal.img} alt={principal.nombre} fill sizes="(max-width:768px) 62vw, 36vw" priority={k === 0}
                        className="object-cover transition-transform duration-700 group-hover:scale-105" unoptimized={principal.img.endsWith(".svg")} />
                      {principal.antes && principal.antes > principal.precio && (
                        <span className="badge badge-deal absolute left-2.5 top-2.5 shadow">
                          -{Math.round(((principal.antes - principal.precio) / principal.antes) * 100)}%
                        </span>
                      )}
                    </Link>
                  )}
                  {conFotos && resto.slice(0, 2).map((p) => (
                    <Link key={p.slug} href={`/producto/${p.slug}`} tabIndex={visible ? 0 : -1} aria-label={`${p.nombre} · ${usd(p.precio)} USD`}
                      className="group relative aspect-square overflow-hidden rounded-2xl bg-white md:aspect-auto">
                      <Image src={p.img} alt="" fill sizes="(max-width:768px) 30vw, 18vw" className="object-cover transition-transform duration-700 group-hover:scale-105" unoptimized={p.img.endsWith(".svg")} />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[color:var(--color-navy-deep)]/90 to-transparent px-2 pb-1.5 pt-6 text-right font-display text-xs font-extrabold text-white sm:text-sm">
                        {usd(p.precio)} USD
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

      </div>

      {/* Flechas y puntos, debajo para no tapar el texto ni las fotos */}
      {n > 1 && (
        <div className="flex items-center justify-center gap-3 px-4 pb-4">
          <button type="button" onClick={() => ir(i - 1)} aria-label={t("home.promoPrev")}
            className="grid h-10 w-10 place-items-center rounded-full border border-white/20 text-white transition hover:bg-white/10">
            <Icon name="chevronLeft" size={18} />
          </button>
          <div className="flex items-center gap-1">
            {slides.map((s, k) => (
              <button key={s.slug} type="button" onClick={() => ir(k)} aria-label={`${t("home.promoSlide")} ${k + 1}: ${s.nombre}`} aria-current={k === i}
                className="grid h-8 min-w-6 place-items-center px-1">
                <span className={`block h-1.5 rounded-full transition-all duration-300 ${k === i ? "w-7 bg-[color:var(--color-emphasis)]" : "w-2.5 bg-white/35 hover:bg-white/60"}`} />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => ir(i + 1)} aria-label={t("home.promoNext")}
            className="grid h-10 w-10 place-items-center rounded-full border border-white/20 text-white transition hover:bg-white/10">
            <Icon name="chevronRight" size={18} />
          </button>
        </div>
      )}
    </section>
  );
}
