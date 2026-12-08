"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";

export type CategoriaTop = { slug: string; nombre: string; total: number; img: string | null; icono: string };

/**
 * Tarjeta "Categorías principales" que se monta sobre el borde inferior del
 * banner. Cada categoría lleva la foto de uno de sus productos en un círculo.
 * En móvil se desliza con el dedo; en escritorio aparecen flechas cuando no
 * caben todas.
 */
export default function TopCategories({ items, title }: { items: CategoriaTop[]; title: string }) {
  const { t } = usePreferences();
  const ref = useRef<HTMLUListElement>(null);
  const [bordes, setBordes] = useState({ ini: true, fin: true });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setBordes({ ini: el.scrollLeft <= 4, fin: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    medir();
    el.addEventListener("scroll", medir, { passive: true });
    window.addEventListener("resize", medir);
    return () => { el.removeEventListener("scroll", medir); window.removeEventListener("resize", medir); };
  }, []);

  const mover = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section aria-labelledby="top-categorias" className="card relative px-3 pb-3 pt-4 sm:px-5 sm:pt-5">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 id="top-categorias" className="font-display text-lg font-extrabold text-navy sm:text-xl">{title}</h2>
        <Link href="/catalogo" className="flex shrink-0 items-center gap-1 text-sm font-bold text-[color:var(--color-action)] transition hover:text-navy">
          {t("home.seeAll")} <Icon name="arrowRight" size={15} />
        </Link>
      </div>
      <div className="relative mt-2">
        <ul ref={ref} className="no-scrollbar flex snap-x snap-mandatory gap-1 overflow-x-auto scroll-smooth sm:gap-2">
          {items.map((c) => (
            <li key={c.slug} className="relative w-[5.6rem] shrink-0 snap-start sm:w-28 lg:w-[7.5rem]">
              <Link href={`/catalogo?categoria=${c.slug}`} className="group flex flex-col items-center gap-2 rounded-2xl px-1 py-2 text-center transition hover:bg-[color:var(--color-canvas)]">
                <span className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-[color:var(--color-canvas)] ring-1 ring-slate-200 transition group-hover:ring-2 group-hover:ring-[color:var(--color-action)] sm:h-20 sm:w-20">
                  {c.img ? (
                    <Image src={c.img} alt="" fill sizes="80px" className="object-cover transition-transform duration-500 group-hover:scale-110" unoptimized={c.img.endsWith(".svg")} />
                  ) : (
                    <Icon name={c.icono} size={28} className="text-navy" />
                  )}
                </span>
                <span className="line-clamp-2 text-xs font-semibold leading-tight text-slate-700 group-hover:text-navy sm:text-[13px]">{c.nombre}</span>
                <span className="sr-only">{c.total} {t("home.products")}</span>
              </Link>
            </li>
          ))}
        </ul>
        {!bordes.ini && (
          <button type="button" onClick={() => mover(-1)} aria-label={t("home.promoPrev")}
            className="absolute -left-2 top-8 hidden h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-navy shadow-md transition hover:border-[color:var(--color-action)] sm:grid">
            <Icon name="chevronLeft" size={18} />
          </button>
        )}
        {!bordes.fin && (
          <button type="button" onClick={() => mover(1)} aria-label={t("home.promoNext")}
            className="absolute -right-2 top-8 hidden h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-navy shadow-md transition hover:border-[color:var(--color-action)] sm:grid">
            <Icon name="chevronRight" size={18} />
          </button>
        )}
      </div>
    </section>
  );
}
