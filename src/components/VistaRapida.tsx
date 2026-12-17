"use client";
import { usd } from "@/lib/dinero";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Icon from "@/components/brand/Icon";
import AddToCart, { type VariantOpt } from "@/components/AddToCart";
import { usePreferences } from "@/components/site/Preferences";
import { useCart } from "@/components/CartProvider";

type Ficha = {
  id: number; slug: string; sku: string; nombre: string; descripcion: string; marca: string | null;
  categoria: { slug: string; nombre: string } | null; precio: number; antes: number | null;
  fotos: string[]; stock: number; variantes: VariantOpt[];
};

/**
 * «Vista rápida» de una tarjeta de producto: abre una ventana con fotos,
 * precio, existencias y el botón de añadir al carrito, sin salir de la lista.
 * Va como hermano del enlace de la tarjeta (un botón dentro de un enlace no es
 * HTML válido) y se coloca encima de la foto con CSS (.pc-rapida).
 */
export default function VistaRapida({ slug, nombre }: { slug: string; nombre: string }) {
  const { t } = usePreferences();
  const [abierta, setAbierta] = useState(false);
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [error, setError] = useState(false);
  const [foto, setFoto] = useState(0);
  const caja = useRef<HTMLDivElement>(null);
  const cerrar = useCallback(() => setAbierta(false), []);
  // Al añadir se abre el panel del carrito: la vista rápida le cede el sitio.
  const { panel } = useCart();
  useEffect(() => { if (panel) setAbierta(false); }, [panel]);

  const abrir = () => {
    setAbierta(true);
    if (ficha) return;
    setError(false);
    fetch(`/api/products/rapida?slug=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Ficha) => { setFicha(d); setFoto(0); })
      .catch(() => setError(true));
  };

  useEffect(() => {
    if (!abierta) return;
    const previo = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar(); };
    document.addEventListener("keydown", esc);
    const id = window.setTimeout(() => caja.current?.querySelector<HTMLElement>("button")?.focus(), 30);
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", esc);
      previo?.focus?.();
    };
  }, [abierta, cerrar]);

  const off = ficha?.antes ? Math.round(((ficha.antes - ficha.precio) / ficha.antes) * 100) : 0;

  return (
    <>
      <button type="button" onClick={abrir} className="pc-rapida" aria-haspopup="dialog" aria-label={t("qv.openFor").replace("{name}", nombre)}>
        <Icon name="eye" size={15} /> <span>{t("qv.open")}</span>
      </button>
      {abierta && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true" aria-label={t("qv.title").replace("{name}", nombre)}>
          <div className="qv-velo fixed inset-0 bg-[rgb(6_24_51_/_0.6)] backdrop-blur-sm" onClick={cerrar} aria-hidden />
          <div className="relative flex min-h-full items-center justify-center p-3 sm:p-6">
            <div ref={caja} className="qv-caja ventana relative grid w-full max-w-4xl overflow-hidden shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)] md:grid-cols-2">
              <button type="button" onClick={cerrar} aria-label={t("gallery.close")} className="panel-cerrar absolute right-3 top-3 z-10 !bg-white/90 !text-navy shadow">
                <Icon name="close" size={18} />
              </button>
              {!ficha && !error && (
                <div className="col-span-full grid min-h-[22rem] place-items-center text-slate-500"><Icon name="spinner" size={28} className="animate-spin" /></div>
              )}
              {error && (
                <div className="col-span-full p-8 text-center">
                  <p className="text-slate-600">{t("qv.error")}</p>
                  <Link href={`/producto/${slug}`} className="btn btn-emphasis mt-4">{t("qv.full")}</Link>
                </div>
              )}
              {ficha && (
                <>
                  <div className="bg-slate-50 p-4">
                    <div className="relative aspect-square overflow-hidden rounded-xl bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img key={foto} src={ficha.fotos[foto] || "/placeholder.svg"} alt={ficha.nombre} className="qv-foto h-full w-full object-contain" />
                      {off > 0 && <span className="absolute left-3 top-3 grid h-12 w-12 place-items-center rounded-full bg-[color:var(--color-emphasis)] font-display text-sm font-extrabold text-[#061a3d]">-{off}%</span>}
                    </div>
                    {ficha.fotos.length > 1 && (
                      <div className="mt-3 flex gap-2 overflow-x-auto">
                        {ficha.fotos.map((f, i) => (
                          <button key={f + i} type="button" onClick={() => setFoto(i)} aria-label={t("qv.photo").replace("{n}", String(i + 1))} aria-pressed={i === foto}
                            className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white transition ${i === foto ? "border-[color:var(--color-emphasis)]" : "border-transparent opacity-70 hover:opacity-100"}`}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={f} alt="" loading="lazy" className="h-full w-full object-contain" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-3 p-5 sm:p-7">
                    <div className="flex flex-wrap items-center gap-2 pr-10 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      {ficha.marca && <span>{ficha.marca}</span>}
                      {ficha.marca && ficha.categoria && <span aria-hidden>·</span>}
                      {ficha.categoria && <Link href={`/catalogo?categoria=${ficha.categoria.slug}`} onClick={cerrar} className="hover:text-navy">{ficha.categoria.nombre}</Link>}
                    </div>
                    <h2 className="font-display text-2xl font-extrabold leading-tight text-navy">{ficha.nombre}</h2>
                    <p className="font-mono text-xs text-slate-400">SKU {ficha.sku}</p>
                    {ficha.antes && (
                      <p className="flex items-center gap-2 text-sm">
                        <s className="text-slate-400">{usd(ficha.antes)} USD</s>
                        <span className="badge badge-deal">-{off}%</span>
                      </p>
                    )}
                    {ficha.descripcion && <p className="text-sm leading-relaxed text-slate-600">{ficha.descripcion}</p>}
                    <div className="mt-1 border-t border-slate-100 pt-4">
                      <AddToCart productId={ficha.id} stock={ficha.stock} basePriceUsd={ficha.precio} variants={ficha.variantes} />
                    </div>
                    <Link href={`/producto/${ficha.slug}`} onClick={cerrar} className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-bold text-[color:var(--color-action-deep)] hover:underline">
                      {t("qv.full")} <Icon name="arrowRight" size={14} />
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
