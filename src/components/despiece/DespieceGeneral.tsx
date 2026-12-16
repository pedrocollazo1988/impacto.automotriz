"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/brand/Icon";
import { useCart } from "@/components/CartProvider";
import { usePreferences } from "@/components/site/Preferences";
import { enContenido } from "@/lib/contenido-en";
import { usd as money } from "@/lib/dinero";

export type PiezaGeneral = {
  number: number;
  x: number;
  y: number;
  /** Punto de la pieza al que apunta la guía del globo, en % de la lámina. */
  ax: number;
  ay: number;
  /** La misma pieza en la lámina de su sistema, donde aparece aislada. */
  detalle: { image: string; ax: number; ay: number };
  system: { slug: string; name: string };
  product: {
    id: number; slug: string; sku: string; name: string; priceUsd: number; stock: number;
    image: string | null; specs: Record<string, string>; packQty: number | null;
    variants: { id: number; name: string; priceUsd: number | null; stock: number }[];
  };
};

/** Trozo de una foto real del vehículo donde se ve la pieza. */
export type RecorteFotoDatos = { src: string; ancho: number; alto: number; x: number; y: number };

type Props = {
  vehicleSlug: string; image: string; piezas: PiezaGeneral[];
  /** Sin el dibujo general: solo el catálogo de componentes, con fotos reales. */
  sinDibujo?: boolean;
  /** Recorte de la foto real de cada pieza, por referencia. */
  recortes?: Record<string, RecorteFotoDatos>;
};

const ZOOM_MIN = 1, ZOOM_MAX = 3, ZOOM_PASO = 0.5;

const conFoto = (src: string | null) => !!src && !src.endsWith("placeholder.svg");

// Vista general del vehículo: el dibujo completo con un número por pieza, la
// ficha de la pieza elegida al lado y, debajo, el catálogo de componentes con
// filtro por familia. Al elegir una pieza en cualquiera de los tres sitios se
// marca en los otros dos.
export default function DespieceGeneral({ vehicleSlug, image, piezas, sinDibujo = false, recortes = {} }: Props) {
  const { t, lang } = usePreferences();
  const { items, add } = useCart();
  const [activa, setActiva] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [desp, setDesp] = useState({ x: 0, y: 0 });
  const [familia, setFamilia] = useState("todas");
  const [modo, setModo] = useState<"foto" | "diagrama">("foto");
  const arrastre = useRef<{ x: number; y: number; dx: number; dy: number; movido: boolean } | null>(null);
  const marco = useRef<HTMLDivElement>(null);
  const visor = useRef<HTMLDivElement>(null);

  const familias = useMemo(() => {
    const vistas = new Map<string, string>();
    piezas.forEach((p) => vistas.set(p.system.slug, p.system.name));
    return [...vistas.entries()];
  }, [piezas]);
  const pieza = piezas.find((p) => p.number === activa) ?? null;
  const lista = piezas.filter((p) => familia === "todas" || p.system.slug === familia);

  // El desplazamiento se limita para que el dibujo nunca deje el marco vacío.
  const limitar = (x: number, y: number, z: number) => {
    const el = marco.current;
    if (!el) return { x, y };
    const mx = (el.clientWidth * (z - 1)) / 2, my = (el.clientHeight * (z - 1)) / 2;
    return { x: Math.max(-mx, Math.min(mx, x)), y: Math.max(-my, Math.min(my, y)) };
  };
  const cambiarZoom = (z: number) => {
    const nz = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
    setZoom(nz);
    setDesp((d) => limitar(d.x, d.y, nz));
  };
  // Centra la pieza elegida cuando el dibujo está ampliado.
  const centrarEn = (p: PiezaGeneral, z = zoom) => {
    const el = marco.current;
    if (!el || z <= 1) return;
    const x = (50 - p.x) / 100 * el.clientWidth * z, y = (50 - p.y) / 100 * el.clientHeight * z;
    setDesp(limitar(x, y, z));
  };
  const elegir = (p: PiezaGeneral, desdeCatalogo = false) => {
    setActiva(p.number);
    if (desdeCatalogo) {
      const z = Math.max(zoom, 2);
      setZoom(z);
      centrarEn(p, z);
      visor.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    const url = new URL(window.location.href);
    url.searchParams.set("pieza", p.product.sku);
    window.history.replaceState(null, "", url.toString());
  };

  useEffect(() => {
    const sku = new URLSearchParams(window.location.search).get("pieza");
    const p = sku ? piezas.find((x) => x.product.sku === sku) : null;
    if (p) setActiva(p.number);
  }, [piezas]);

  const stockDe = (p: PiezaGeneral) => {
    const prod = p.product;
    const enCarritoDe = (vId: number | null) => items.filter((i) => i.productId === prod.id && (i.variantId ?? null) === vId).reduce((s, i) => s + i.qty, 0);
    const variante = prod.variants.find((v) => Math.min(prod.stock, v.stock) > enCarritoDe(v.id));
    const stock = prod.variants.length ? (variante ? Math.min(prod.stock, variante.stock) : 0) : prod.stock;
    const libre = Math.max(0, stock - enCarritoDe(variante?.id ?? null));
    return { variante, stock, libre };
  };
  const anadir = (p: PiezaGeneral) => {
    const { variante, stock } = stockDe(p);
    add(p.product.id, 1, variante?.id ?? null, stock);
  };

  // Miniatura de una pieza sin foto propia: su recorte de la foto real del
  // vehículo o, con el dibujo a la vista, su recorte del dibujo.
  const miniatura = (p: PiezaGeneral) => {
    const r = recortes[p.product.sku];
    if (r) return <RecorteFoto {...r} />;
    if (!sinDibujo) return <RecorteDibujo image={p.detalle.image} x={p.detalle.ax} y={p.detalle.ay} />;
    return <span aria-hidden className="absolute inset-0 grid place-items-center bg-slate-50 text-slate-300"><Icon name="box" size={34} /></span>;
  };

  return (
    <div>
      {!sinDibujo && <div ref={visor} className="grid scroll-mt-28 gap-5 lg:grid-cols-12 lg:items-start">
        {/* ── Dibujo ── */}
        <div className="lg:col-span-8">
          <div className="adm-panel overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
              <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-slate-400">
                <Icon name="ruler" size={13} /> {t("parts.generalHint")}
              </p>
              <div className="flex items-center gap-1" role="group" aria-label={t("parts.zoomGroup")}>
                <button className="btn btn-ghost btn-xs" onClick={() => cambiarZoom(zoom - ZOOM_PASO)} disabled={zoom <= ZOOM_MIN} aria-label={t("parts.zoomOut")}>
                  <Icon name="minus" size={13} />
                </button>
                <span className="w-12 text-center font-mono text-xs text-slate-500" aria-live="polite">{Math.round(zoom * 100)}%</span>
                <button className="btn btn-ghost btn-xs" onClick={() => cambiarZoom(zoom + ZOOM_PASO)} disabled={zoom >= ZOOM_MAX} aria-label={t("parts.zoomIn")}>
                  <Icon name="plus" size={13} />
                </button>
                <button className="btn btn-ghost btn-xs" onClick={() => { setZoom(1); setDesp({ x: 0, y: 0 }); }} disabled={zoom === 1} aria-label={t("parts.zoomReset")}>
                  <Icon name="refresh" size={13} />
                </button>
              </div>
            </div>
            <div
              ref={marco}
              className={`relative w-full touch-none overflow-hidden bg-white ${zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
              style={{ aspectRatio: "3 / 2" }}
              onPointerDown={(e) => {
                if (zoom <= 1) return;
                arrastre.current = { x: e.clientX, y: e.clientY, dx: desp.x, dy: desp.y, movido: false };
              }}
              onPointerMove={(e) => {
                const a = arrastre.current;
                if (!a) return;
                const mx = e.clientX - a.x, my = e.clientY - a.y;
                if (Math.abs(mx) + Math.abs(my) > 4) a.movido = true;
                setDesp(limitar(a.dx + mx, a.dy + my, zoom));
              }}
              onPointerUp={() => { arrastre.current = null; }}
              onPointerLeave={() => { arrastre.current = null; }}
              onWheel={(e) => { if (e.ctrlKey) { e.preventDefault(); cambiarZoom(zoom + (e.deltaY < 0 ? ZOOM_PASO : -ZOOM_PASO)); } }}
            >
              <div
                className="relative h-full w-full transition-transform duration-200 ease-out"
                style={{ transform: `translate(${desp.x}px, ${desp.y}px) scale(${zoom})` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image} alt={t("parts.generalAlt")} className="h-full w-full select-none object-contain" draggable={false} />
                {piezas.map((p) => {
                  const on = activa === p.number;
                  return (
                    <button
                      key={p.number}
                      onClick={(e) => { e.stopPropagation(); if (!arrastre.current?.movido) elegir(p); }}
                      style={{ left: `${p.x}%`, top: `${p.y}%`, width: "2.7%", transform: "translate(-50%, -50%)" }}
                      aria-label={t("parts.pinAria").replace("{n}", String(p.number)).replace("{name}", p.product.name)}
                      aria-pressed={on}
                      className={`absolute aspect-square rounded-full transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[color:var(--color-action)]/40 ${
                        on
                          ? "z-20 bg-[color:var(--color-action)] ring-2 ring-[color:var(--color-action)]"
                          : "z-10 hover:bg-[color:var(--color-action)]/15 hover:ring-2 hover:ring-[color:var(--color-action)]/60"
                      }`}
                    >
                      <span className={on ? "text-[10px] font-bold text-white sm:text-xs" : "sr-only"}>{p.number}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
            <Icon name="info" size={12} /> {t("parts.generalNote")}
          </p>
        </div>

        {/* ── Ficha de la pieza ── */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[calc(var(--sticky-top,80px)+12px)]">
          <div className="adm-panel">
            <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
              <h2 className="font-mono text-[11px] uppercase tracking-widest text-slate-400">{t("parts.cardTitle")}</h2>
              {pieza && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[color:var(--color-ok)]/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  <Icon name="check" size={11} /> {t("parts.identified")}
                </span>
              )}
            </div>
            {!pieza ? (
              <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-slate-400"><Icon name="search" size={20} /></span>
                <p className="text-sm font-semibold text-navy">{t("parts.pickTitle")}</p>
                <p className="text-xs leading-relaxed text-slate-500">{t("parts.pickText")}</p>
              </div>
            ) : (
              <FichaPieza
                pieza={pieza}
                vehicleSlug={vehicleSlug}
                libre={stockDe(pieza).libre}
                onAdd={() => anadir(pieza)}
                t={t}
                lang={lang}
              />
            )}
          </div>
        </aside>
      </div>}

      {/* ── Catálogo de componentes ── */}
      <section className={sinDibujo ? "" : "mt-10"} aria-labelledby="catalogo-componentes">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="catalogo-componentes" className="font-display text-2xl font-extrabold text-navy">{t("parts.componentsTitle")}</h2>
            <p className="mt-0.5 text-sm text-slate-500">{t(sinDibujo ? "parts.componentsTextPhotos" : "parts.componentsText").replace("{n}", String(lista.length))}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="familia">{t("parts.family")}</label>
            <select id="familia" value={familia} onChange={(e) => setFamilia(e.target.value)} className="input h-9 min-w-44 py-0 text-sm">
              <option value="todas">{t("parts.allFamilies")}</option>
              {familias.map(([slug, nombre]) => <option key={slug} value={slug}>{enContenido(nombre, lang)}</option>)}
            </select>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5" role="group" aria-label={t("parts.viewMode")}>
              {(["foto", "diagrama"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setModo(m)}
                  aria-pressed={modo === m}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${modo === m ? "bg-[color:var(--color-navy)] text-white" : "text-slate-600 hover:text-navy"}`}
                >
                  <Icon name={m === "foto" ? "image" : sinDibujo ? "grid" : "ruler"} size={13} /> {t(m === "foto" ? "parts.withPhoto" : sinDibujo ? "parts.inList" : "parts.inDiagram")}
                </button>
              ))}
            </div>
          </div>
        </div>

        {modo === "foto" ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {lista.map((p) => {
              const on = activa === p.number;
              const { libre } = stockDe(p);
              return (
                <li key={p.number}>
                  <Tarjeta
                    href={sinDibujo ? `/producto/${p.product.slug}` : null}
                    onClick={() => elegir(p, true)}
                    className={`adm-panel group flex h-full w-full flex-col overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-lg ${on ? "ring-2 ring-[color:var(--color-action)]" : ""}`}
                  >
                    <span className="relative block aspect-[4/3] w-full overflow-hidden border-b border-slate-100 bg-white">
                      {conFoto(p.product.image) ? (
                        <Image src={p.product.image!} alt={p.product.name} fill sizes="(max-width:640px) 50vw, (max-width:1024px) 33vw, 25vw" className="object-cover" />
                      ) : (
                        miniatura(p)
                      )}
                      <span className="absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full border border-[color:var(--color-navy)] bg-white text-xs font-bold text-navy">{p.number}</span>
                    </span>
                    <span className="flex flex-1 flex-col p-3">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{enContenido(p.system.name, lang)}</span>
                      <span className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-navy">{p.product.name}</span>
                      <span className="mt-0.5 font-mono text-[11px] text-slate-400">{p.product.sku}</span>
                      <span className="mt-auto flex items-end justify-between pt-2">
                        <span className="font-display text-base font-extrabold text-navy">{money(p.product.priceUsd)} <span className="text-[10px] font-bold text-slate-400">USD</span></span>
                        <span className={`text-[10px] font-semibold ${libre > 0 ? "text-emerald-700" : "text-red-700"}`}>
                          {libre > 0 ? t("parts.available").replace("{n}", String(libre)) : t("catalog.outStock")}
                        </span>
                      </span>
                    </span>
                  </Tarjeta>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="adm-panel overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left font-mono text-[11px] uppercase tracking-widest text-slate-400">
                  <th className="px-3 py-2 font-medium">{t("parts.colNumber")}</th>
                  <th className="px-3 py-2 font-medium">{t("parts.colPart")}</th>
                  <th className="px-3 py-2 font-medium">{t("parts.colFamily")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("parts.colPrice")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("parts.colStock")}</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lista.map((p) => {
                  const on = activa === p.number;
                  const { libre } = stockDe(p);
                  return (
                    <tr key={p.number} className={on ? "bg-[color:var(--color-action)]/8" : "hover:bg-slate-50"}>
                      <td className="px-3 py-2">
                        {sinDibujo ? (
                          <span className="grid h-7 w-7 place-items-center rounded-full border border-[color:var(--color-navy)] text-xs font-bold text-navy">{p.number}</span>
                        ) : (
                          <button onClick={() => elegir(p, true)} className="grid h-7 w-7 place-items-center rounded-full border border-[color:var(--color-navy)] text-xs font-bold text-navy hover:bg-[color:var(--color-navy)] hover:text-white" aria-label={t("parts.locate").replace("{n}", String(p.number))}>
                            {p.number}
                          </button>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <Link href={`/producto/${p.product.slug}`} className="font-semibold text-navy hover:underline">{p.product.name}</Link>
                        <p className="font-mono text-[11px] text-slate-400">{p.product.sku}</p>
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-500">
                        {sinDibujo ? enContenido(p.system.name, lang) : (
                          <Link href={`/despiece/${vehicleSlug}/${p.system.slug}?pieza=${p.product.sku}`} className="hover:text-navy hover:underline">{enContenido(p.system.name, lang)}</Link>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-xs font-bold text-navy">{money(p.product.priceUsd)}</td>
                      <td className={`px-3 py-2 text-right text-xs font-semibold ${libre > 0 ? "text-emerald-700" : "text-red-700"}`}>
                        {libre > 0 ? t("parts.available").replace("{n}", String(libre)) : t("catalog.outStock")}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button disabled={libre <= 0} onClick={() => anadir(p)} className="btn btn-primary btn-xs disabled:opacity-40">
                          <Icon name="cart" size={12} /> {t("parts.add")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

// Tarjeta del catálogo: enlace a la ficha del producto o botón que la marca en el dibujo.
function Tarjeta({ href, onClick, className, children }: { href: string | null; onClick: () => void; className: string; children: ReactNode }) {
  return href
    ? <Link href={href} className={className}>{children}</Link>
    : <button onClick={onClick} className={className}>{children}</button>;
}

// Recorte de una foto real del vehículo, ampliado y centrado en la pieza
// (marco 4:3). Las fotos tienen el fondo blanco, así que el borde no se nota.
function RecorteFoto({ src, ancho, alto, x, y }: RecorteFotoDatos) {
  const k = 2.2;
  const left = 50 - x * k;
  const top = 50 - y * k * (alto / ancho) / 0.75;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src} alt="" aria-hidden loading="lazy" decoding="async"
      className="absolute max-w-none select-none bg-white"
      style={{ width: `${k * 100}%`, left: `${left}%`, top: `${top}%` }}
    />
  );
}

// Cuando la pieza aún no tiene foto real se muestra su recorte del dibujo
// general, ampliado y centrado en la pieza, en vez de un marcador genérico.
// El marco es 4:3 y la lámina 3:2; con la lámina a 2 veces el ancho del marco,
// estas posiciones de fondo dejan el punto (x, y) en el centro.
function RecorteDibujo({ image, x, y }: { image: string; x: number; y: number }) {
  const k = 2, alto = (k * 2) / 3 / 0.75; // alto de la lámina en altos de marco
  const px = (0.5 - (x / 100) * k) / (1 - k), py = (0.5 - (y / 100) * alto) / (1 - alto);
  const pct = (n: number) => `${Math.max(0, Math.min(100, n * 100)).toFixed(2)}%`;
  return (
    <span
      aria-hidden
      className="absolute inset-0 bg-white bg-no-repeat"
      style={{ backgroundImage: `url(${image})`, backgroundSize: `${k * 100}% auto`, backgroundPosition: `${pct(px)} ${pct(py)}` }}
    />
  );
}

function FichaPieza({ pieza, vehicleSlug, libre, onAdd, t, lang }: {
  pieza: PiezaGeneral; vehicleSlug: string; libre: number; onAdd: () => void;
  t: (k: string) => string; lang: string;
}) {
  const prod = pieza.product;
  return (
    <div className="p-4">
      <div className="relative mb-3 aspect-[4/3] overflow-hidden rounded-lg border border-slate-100 bg-white">
        {conFoto(prod.image) ? (
          <Image src={prod.image!} alt={prod.name} fill sizes="(max-width:1024px) 100vw, 380px" className="object-cover" />
        ) : (
          <RecorteDibujo image={pieza.detalle.image} x={pieza.detalle.ax} y={pieza.detalle.ay} />
        )}
        <span className="absolute left-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-[color:var(--color-navy)] text-sm font-bold text-white">{pieza.number}</span>
        <span className="absolute bottom-2 left-2 rounded bg-white/90 px-1.5 py-0.5 text-[10px] text-slate-500">
          {conFoto(prod.image) ? t("parts.photoReference") : t("parts.drawingReference")}
        </span>
      </div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{enContenido(pieza.system.name, lang)}</p>
      <h3 className="mt-0.5 font-display text-lg font-extrabold leading-tight text-navy">{prod.name}</h3>
      <p className="mt-0.5 font-mono text-[11px] text-slate-400">{t("parts.ref")} {prod.sku}</p>
      <dl className="mt-2 space-y-0.5 text-xs text-slate-600">
        {Object.entries(prod.specs).slice(0, 4).map(([k, v]) => (
          <div key={k} className="flex gap-1.5"><dt className="text-slate-400">{k}:</dt><dd className="font-medium">{v}</dd></div>
        ))}
      </dl>
      {prod.packQty != null && prod.packQty > 1 && (
        <p className="mt-2 inline-flex items-center gap-1 rounded-md bg-[color:var(--color-action)]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[color:var(--color-action-deep)]">
          <Icon name="box" size={10} /> {t("parts.packQty").replace("{n}", String(prod.packQty))}
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t("parts.salePrice")}</p>
          <p className="font-display text-xl font-extrabold text-navy">{money(prod.priceUsd)} <span className="text-[10px] font-bold text-slate-400">USD</span></p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t("parts.currentStock")}</p>
          <p className={`mt-1 text-sm font-bold ${libre > 0 ? "text-emerald-700" : "text-red-700"}`}>
            {libre > 0 ? t("parts.available").replace("{n}", String(libre)) : t("catalog.outStock")}
          </p>
        </div>
      </div>
      <button disabled={libre <= 0} onClick={onAdd} className="btn btn-primary mt-3 w-full disabled:opacity-40">
        <Icon name="cart" size={14} /> {t("parts.addToCart")}
      </button>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Link href={`/producto/${prod.slug}`} className="btn btn-ghost btn-xs justify-center">{t("parts.viewProduct")}</Link>
        <Link href={`/despiece/${vehicleSlug}/${pieza.system.slug}?pieza=${prod.sku}`} className="btn btn-ghost btn-xs justify-center">{t("parts.viewInSheet")}</Link>
      </div>
    </div>
  );
}
