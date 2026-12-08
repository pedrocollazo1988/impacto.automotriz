"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";

/**
 * Tira horizontal deslizable con su cabecera: título a la izquierda y, a la
 * derecha, flechas redondas y una barra fina que marca por dónde va. En móvil
 * se desliza con el dedo (scroll-snap); las flechas aparecen desde tablet.
 * Los elementos llegan ya pintados desde el servidor: este componente solo
 * mueve el scroll, así que hidratarlo cuesta poco.
 */
export default function Rail({
  heading,
  children,
  oscuro = false,
  flechasAbajo = false,
  className = "",
}: {
  heading?: ReactNode;
  flechasAbajo?: boolean;
  children: ReactNode;
  oscuro?: boolean;
  className?: string;
}) {
  const { t } = usePreferences();
  const ref = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState({ ini: true, fin: false, avance: 0, visible: 1 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const max = el.scrollWidth - el.clientWidth;
      setEstado({
        ini: el.scrollLeft <= 4,
        fin: el.scrollLeft >= max - 4,
        avance: max > 0 ? el.scrollLeft / max : 0,
        visible: el.scrollWidth > 0 ? el.clientWidth / el.scrollWidth : 1,
      });
    };
    medir();
    el.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    return () => { el.removeEventListener("scroll", medir); window.removeEventListener("resize", medir); };
  }, []);

  const mover = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: "smooth" });
  const desborda = estado.visible < 0.999;
  const boton = oscuro
    ? "bg-white/10 text-white hover:bg-white/20 disabled:opacity-35"
    : "bg-slate-100 text-navy hover:bg-slate-200 disabled:opacity-40";

  const controles = desborda && (
          <div className="hidden shrink-0 items-center gap-3 sm:flex">
            <button type="button" onClick={() => mover(-1)} disabled={estado.ini} aria-label={t("home.promoPrev")} className={`grid h-11 w-11 place-items-center rounded-full transition ${boton}`}>
              <Icon name="chevronLeft" size={20} />
            </button>
            <span aria-hidden className={`relative h-1 w-20 overflow-hidden rounded-full ${oscuro ? "bg-white/20" : "bg-slate-200"}`}>
              <span className={`absolute inset-y-0 left-0 rounded-full ${oscuro ? "bg-white" : "bg-[color:var(--color-navy)]"}`}
                style={{ width: `${Math.max(estado.visible, 0.15) * 100}%`, transform: `translateX(${estado.avance * (1 / Math.max(estado.visible, 0.15) - 1) * 100}%)` }} />
            </span>
            <button type="button" onClick={() => mover(1)} disabled={estado.fin} aria-label={t("home.promoNext")} className={`grid h-11 w-11 place-items-center rounded-full transition ${boton}`}>
              <Icon name="chevronRight" size={20} />
            </button>
          </div>
  );

  return (
    <div className={className}>
      {!flechasAbajo && (
        <div className="mb-5 flex items-end justify-between gap-4">
          <div className="min-w-0">{heading}</div>
          {controles}
        </div>
      )}
      {flechasAbajo && heading}
      <div ref={ref} className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0 sm:gap-4">
        {children}
      </div>
      {flechasAbajo && controles && <div className="mt-3 flex justify-end">{controles}</div>}
    </div>
  );
}
