"use client";
import { usd } from "@/lib/dinero";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePreferences } from "@/components/site/Preferences";

const CLAVE = "ia_vistos";
const MAX = 12;
type Mini = { slug: string; nombre: string; marca: string | null; precio: number; antes: number | null; foto: string | null; stock: number };

/** Guarda la ficha actual en «vistos recientemente» (solo en este navegador)
 *  y pinta los demás productos vistos, del más reciente al más antiguo. */
export default function VistosRecientes({ slug }: { slug: string }) {
  const { t } = usePreferences();
  const [lista, setLista] = useState<Mini[]>([]);

  useEffect(() => {
    let previos: string[] = [];
    try { previos = JSON.parse(localStorage.getItem(CLAVE) || "[]"); } catch {}
    if (!Array.isArray(previos)) previos = [];
    const otros = previos.filter((s) => typeof s === "string" && s !== slug);
    try { localStorage.setItem(CLAVE, JSON.stringify([slug, ...otros].slice(0, MAX))); } catch {}
    if (!otros.length) return;
    const control = new AbortController();
    fetch(`/api/products/rapida?slugs=${encodeURIComponent(otros.slice(0, 8).join(","))}`, { signal: control.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { productos: Mini[] } | null) => setLista(d?.productos ?? []))
      .catch(() => {});
    return () => control.abort();
  }, [slug]);

  if (!lista.length) return null;
  return (
    <section className="mt-12" aria-labelledby="vistos-titulo">
      <h2 id="vistos-titulo" className="font-display text-xl font-extrabold text-navy">{t("recent.title")}</h2>
      <div className="mt-4 flex snap-x gap-4 overflow-x-auto pb-2">
        {lista.map((p) => (
          <Link key={p.slug} href={`/producto/${p.slug}`} className="pc group w-40 shrink-0 snap-start bg-white sm:w-48">
            <span className="pc-media block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.foto || "/placeholder.svg"} alt={p.nombre} loading="lazy" className="pc-img absolute inset-0 h-full w-full" />
            </span>
            <span className="pc-body">
              {p.marca && <span className="pc-brand text-slate-500">{p.marca}</span>}
              <span className="pc-name">{p.nombre}</span>
              <span className="mt-auto pt-2">
                {p.antes && <s className="block text-xs text-slate-500">{usd(p.antes)}</s>}
                <span className={`pc-price ${p.antes ? "text-[color:var(--color-emphasis-ink)]" : "text-navy"}`}>{usd(p.precio)}</span>
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
