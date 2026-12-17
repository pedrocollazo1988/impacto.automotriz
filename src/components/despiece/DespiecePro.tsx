"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/brand/Icon";
import { useCart } from "@/components/CartProvider";
import { usePreferences } from "@/components/site/Preferences";
import { enContenido } from "@/lib/contenido-en";
import { usd as money } from "@/lib/dinero";
import { waHref } from "@/lib/site";
import type { FotoDespiece, PuntoFoto } from "@/lib/kvitova-media";

/** Repuesto del catálogo al que apunta un punto de la foto (por referencia). */
export type PiezaCatalogo = {
  id: number; slug: string; sku: string; name: string; priceUsd: number; stock: number;
  /** Producto visible en la tienda. Si no, su ficha da 404 y no se enlaza. */
  active: boolean;
  image: string | null; packQty: number | null;
  system: { slug: string; name: string };
  variants: { id: number; name: string; priceUsd: number | null; stock: number }[];
};
type Modulo = { desde: number; hasta: number; nombre: { es: string; en: string } };
type Props = {
  fotos: FotoDespiece[];
  piezas: Record<string, PiezaCatalogo>;
  modulos?: Modulo[];
  /** Nombre del vehículo para el mensaje de WhatsApp. */
  vehiculo: string;
};

const ZMIN = 1, ZMAX = 4;
const SIN_SISTEMA = "de-serie";
const conFoto = (src: string | null) => !!src && !src.endsWith("placeholder.svg");
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

type Ref = { f: number; i: number };

/** Ventana visible de la foto y conversión de % de foto a % de ventana. */
const marcoDe = (f: FotoDespiece) => {
  const [x0, y0, x1, y1] = f.encuadre ?? [0, 0, 100, 100];
  const w = x1 - x0, h = y1 - y0;
  return {
    ratio: (f.ancho * w) / (f.alto * h),
    img: { width: `${(100 / w) * 100}%`, height: `${(100 / h) * 100}%`, left: `${(-x0 / w) * 100}%`, top: `${(-y0 / h) * 100}%` },
    p: (pt: { x: number; y: number }) => ({ x: ((pt.x - x0) / w) * 100, y: ((pt.y - y0) / h) * 100 }),
    x0, w,
  };
};

// Despiece sobre las fotos reales: carril de vistas, escenario con zoom y
// arrastre, puntos numerados, lista de piezas sincronizada con buscador y
// filtro por sistema, y ficha con precio, carrito y WhatsApp. Lo que se elige
// en un sitio se marca en todos los demás y queda en la URL para compartirlo.
export default function DespiecePro({ fotos, piezas, modulos, vehiculo }: Props) {
  const { t, lang } = usePreferences();
  const { items, add } = useCart();
  const l = (x: { es: string; en: string }) => (lang === "en" ? x.en : x.es);

  const [actual, setActual] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [sistema, setSistema] = useState("todos");
  const [separado, setSeparado] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoja, setHoja] = useState(false);
  const [anadido, setAnadido] = useState(false);

  const escenario = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLDivElement>(null);
  const toques = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef<{ x: number; y: number; px: number; py: number; d: number; z: number; movido: boolean } | null>(null);

  const foto = fotos[actual];
  const sistemaDe = useCallback((p: PuntoFoto) => (p.sku && piezas[p.sku]?.system.slug) || SIN_SISTEMA, [piezas]);
  const nombreSistema = (slug: string, nombre?: string) => (slug === SIN_SISTEMA ? t("parts.proFactory") : enContenido(nombre ?? "", lang));

  // Sistemas presentes en las fotos, en el orden en que aparecen.
  const sistemas = useMemo(() => {
    const m = new Map<string, { nombre: string; n: number }>();
    fotos.forEach((f) => f.puntos.forEach((p) => {
      const s = sistemaDe(p);
      const prev = m.get(s);
      m.set(s, { nombre: (p.sku && piezas[p.sku]?.system.name) || "", n: (prev?.n ?? 0) + 1 });
    }));
    return [...m.entries()].sort(([a], [b]) => (a === SIN_SISTEMA ? 1 : b === SIN_SISTEMA ? -1 : 0));
  }, [fotos, piezas, sistemaDe]);

  const pasa = useCallback((p: PuntoFoto) => {
    if (sistema !== "todos" && sistemaDe(p) !== sistema) return false;
    if (!q.trim()) return true;
    const pz = p.sku ? piezas[p.sku] : undefined;
    const texto = normal(`${p.nombre.es} ${p.nombre.en} ${p.sku ?? ""} ${pz?.name ?? ""}`);
    return normal(q.trim()).split(/\s+/).every((w) => texto.includes(w));
  }, [sistema, q, piezas, sistemaDe]);

  // Con búsqueda, la lista abarca todas las vistas; sin ella, la vista actual.
  const buscando = q.trim().length > 0;
  const lista: Ref[] = useMemo(() => {
    const out: Ref[] = [];
    fotos.forEach((f, fi) => {
      if (!buscando && fi !== actual) return;
      f.puntos.forEach((p, i) => { if (pasa(p)) out.push({ f: fi, i }); });
    });
    return out;
  }, [fotos, actual, buscando, pasa]);
  const coincidenPorVista = useMemo(() => fotos.map((f) => f.puntos.filter(pasa).length), [fotos, pasa]);

  const punto = sel != null ? foto.puntos[sel] ?? null : null;
  const pieza = punto?.sku ? piezas[punto.sku] : undefined;
  const conModulos = foto.id === "lateral" && !!modulos?.length;
  const verSeparado = conModulos && separado;
  const marco = marcoDe(foto);
  const vertical = marco.ratio < 1;

  // ── Zoom y desplazamiento ──
  // El lienzo (la foto) se puede mover hasta que su borde toque el del escenario.
  const limitar = useCallback((x: number, y: number, z: number) => {
    const el = escenario.current, lz = lienzo.current;
    if (!el || !lz) return { x, y };
    const mx = Math.max(0, (lz.offsetWidth * z - el.clientWidth) / 2 + 16);
    const my = Math.max(0, (lz.offsetHeight * z - el.clientHeight) / 2 + 16);
    return { x: clamp(x, -mx, mx), y: clamp(y, -my, my) };
  }, []);
  const fijarZoom = useCallback((z: number, centro?: { x: number; y: number }) => {
    const nz = clamp(z, ZMIN, ZMAX);
    setZoom(nz);
    setPan((p) => {
      if (centro && lienzo.current) {
        const lz = lienzo.current;
        return limitar((0.5 - centro.x / 100) * lz.offsetWidth * nz, (0.5 - centro.y / 100) * lz.offsetHeight * nz, nz);
      }
      return nz === 1 ? { x: 0, y: 0 } : limitar(p.x * (nz / zoom), p.y * (nz / zoom), nz);
    });
  }, [limitar, zoom]);

  // ── Elegir ──
  const elegir = useCallback((f: number, i: number | null, opts: { volar?: boolean } = {}) => {
    if (f !== actual) { setActual(f); setSeparado(false); setZoom(1); setPan({ x: 0, y: 0 }); }
    setSel(i);
    setAnadido(false);
    if (i != null) {
      setHoja(true);
      const p = marcoDe(fotos[f]).p(fotos[f].puntos[i]);
      if (opts.volar) {
        setTimeout(() => fijarZoom(Math.max(zoom, 2), p), f !== actual ? 80 : 0);
        // En escritorio la lista está al lado: si la foto quedó fuera de la vista, se trae.
        const r = escenario.current?.getBoundingClientRect();
        if (r && window.innerWidth >= 1024 && (r.top < 60 || r.bottom > window.innerHeight)) escenario.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      else if (zoom > 1 && f === actual) fijarZoom(zoom, p);
    }
    const url = new URL(window.location.href);
    url.searchParams.set("vista", fotos[f].id);
    if (i != null) {
      url.searchParams.set("punto", String(i + 1));
      const sku = fotos[f].puntos[i].sku;
      if (sku) url.searchParams.set("pieza", sku); else url.searchParams.delete("pieza");
    } else { url.searchParams.delete("punto"); url.searchParams.delete("pieza"); }
    window.history.replaceState(null, "", url.toString());
  }, [actual, fotos, fijarZoom, zoom]);

  const cambiarVista = (f: number) => elegir(f, null);

  // Enlaces directos: ?pieza=REF, ?vista=id&punto=n y ?sistema=slug.
  useEffect(() => {
    const s = new URLSearchParams(window.location.search);
    const sis = s.get("sistema");
    if (sis) setSistema(sis);
    const sku = s.get("pieza");
    const vista = fotos.findIndex((f) => f.id === s.get("vista"));
    const n = Number(s.get("punto"));
    if (vista >= 0) {
      setActual(vista);
      if (n >= 1 && n <= fotos[vista].puntos.length) setSel(n - 1);
      return;
    }
    if (sku) {
      const f = fotos.findIndex((x) => x.puntos.some((p) => p.sku === sku));
      if (f >= 0) { setActual(f); setSel(fotos[f].puntos.findIndex((p) => p.sku === sku)); }
    } else if (sis) {
      const f = fotos.findIndex((x) => x.puntos.some((p) => sistemaDe(p) === sis));
      if (f >= 0) setActual(f);
    }
  }, [fotos, sistemaDe]);

  // Teclado en el escenario: flechas recorren los puntos, +/- zoom, Esc suelta.
  const visibles = foto.puntos.map((p, i) => ({ p, i })).filter(({ p }) => pasa(p)).map(({ i }) => i);
  const mover = (d: number) => {
    if (!visibles.length) return;
    const k = sel == null ? (d > 0 ? 0 : visibles.length - 1) : (visibles.indexOf(sel) + d + visibles.length) % visibles.length;
    elegir(actual, visibles[k]);
  };
  const teclado = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); mover(1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); mover(-1); }
    else if (e.key === "+" || e.key === "=") fijarZoom(zoom + 0.5);
    else if (e.key === "-") fijarZoom(zoom - 0.5);
    else if (e.key === "Escape") { elegir(actual, null); fijarZoom(1); }
  };

  // Rueda con Ctrl (y el pellizco del trackpad) amplía hacia el cursor.
  useEffect(() => {
    const el = escenario.current;
    if (!el) return;
    const rueda = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom((z) => {
        const nz = clamp(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), ZMIN, ZMAX);
        setPan((p) => (nz === 1 ? { x: 0, y: 0 } : limitar(p.x * (nz / z), p.y * (nz / z), nz)));
        return nz;
      });
    };
    el.addEventListener("wheel", rueda, { passive: false });
    return () => el.removeEventListener("wheel", rueda);
  }, [limitar]);

  // Arrastre con un dedo/ratón y pellizco con dos dedos.
  const abajo = (e: RPointerEvent) => {
    toques.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ps = [...toques.current.values()];
    const d = ps.length > 1 ? Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) : 0;
    gesto.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, d, z: zoom, movido: false };
  };
  const mueve = (e: RPointerEvent) => {
    const g = gesto.current;
    if (!g || !toques.current.has(e.pointerId)) return;
    toques.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const ps = [...toques.current.values()];
    if (ps.length > 1 && g.d > 0) {
      const d = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
      const nz = clamp(g.z * (d / g.d), ZMIN, ZMAX);
      g.movido = true;
      setZoom(nz);
      setPan(nz === 1 ? { x: 0, y: 0 } : limitar(g.px * (nz / g.z), g.py * (nz / g.z), nz));
      return;
    }
    if (zoom <= 1) return;
    const mx = e.clientX - g.x, my = e.clientY - g.y;
    if (Math.abs(mx) + Math.abs(my) > 4) g.movido = true;
    setPan(limitar(g.px + mx, g.py + my, zoom));
  };
  const arriba = (e: RPointerEvent) => {
    toques.current.delete(e.pointerId);
    if (toques.current.size === 0) setTimeout(() => { gesto.current = null; }, 0);
  };

  // ── Carrito ──
  const stockDe = (pz: PiezaCatalogo) => {
    const enCarrito = (vId: number | null) => items.filter((it) => it.productId === pz.id && (it.variantId ?? null) === vId).reduce((s, it) => s + it.qty, 0);
    const variante = pz.variants.find((v) => Math.min(pz.stock, v.stock) > enCarrito(v.id));
    const stock = pz.variants.length ? (variante ? Math.min(pz.stock, variante.stock) : 0) : pz.stock;
    return { variante, stock, libre: Math.max(0, stock - enCarrito(variante?.id ?? null)) };
  };
  const anadir = (pz: PiezaCatalogo) => {
    const { variante, stock } = stockDe(pz);
    add(pz.id, 1, variante?.id ?? null, stock);
    setAnadido(true);
  };

  const mensajeWa = (p: PuntoFoto) => t("parts.proWaMsg")
    .replace("{part}", l(p.nombre))
    .replace("{ref}", p.sku ? ` (${t("parts.ref")} ${p.sku})` : "")
    .replace("{vehicle}", vehiculo);

  const total = fotos.reduce((s, f) => s + f.puntos.length, 0);
  const aLaVenta = new Set(fotos.flatMap((f) => f.puntos.map((p) => p.sku)).filter((s): s is string => !!s && !!piezas[s]?.active)).size;

  return (
    <div className="dsp">
      {/* ── Carril de vistas ── */}
      <div className="dsp-vistas" role="tablist" aria-label={t("parts.proViews")}>
        {fotos.map((f, i) => (
          <button
            key={f.id} role="tab" aria-selected={i === actual} onClick={() => cambiarVista(i)}
            className="dsp-vista"
          >
            <span className="dsp-vista-img">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.src} alt="" aria-hidden loading="lazy" decoding="async" />
            </span>
            <span className="dsp-vista-txt">
              <b>{l(f.titulo)}</b>
              <span>{t("parts.piecesCount").replace("{n}", String(coincidenPorVista[i]))}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* ── Escenario ── */}
        <div className="lg:col-span-8">
          <div className="dsp-marco">
            <div className="dsp-barra">
              <p className="dsp-titulo">
                <span>{l(foto.titulo)}</span>
                <span className="dsp-titulo-sub">{t("parts.proPointsInView").replace("{n}", String(foto.puntos.length))}</span>
              </p>
              <div className="flex items-center gap-1">
                {conModulos && (
                  <button onClick={() => { setSeparado((s) => !s); setSel(null); fijarZoom(1); }} aria-pressed={separado} className="dsp-btn dsp-btn-txt">
                    <Icon name={separado ? "layers" : "grid"} size={14} /> {t(separado ? "parts.photosJoin" : "parts.photosSplit")}
                  </button>
                )}
                <span className="dsp-sep" aria-hidden />
                <div className="flex items-center gap-1" role="group" aria-label={t("parts.zoomGroup")}>
                  <button className="dsp-btn" onClick={() => fijarZoom(zoom - 0.5)} disabled={zoom <= ZMIN || verSeparado} aria-label={t("parts.zoomOut")}><Icon name="minus" size={14} /></button>
                  <span className="dsp-zoom" aria-live="polite">{Math.round(zoom * 100)}%</span>
                  <button className="dsp-btn" onClick={() => fijarZoom(zoom + 0.5, punto ? marco.p(punto) : undefined)} disabled={zoom >= ZMAX || verSeparado} aria-label={t("parts.zoomIn")}><Icon name="plus" size={14} /></button>
                  <button className="dsp-btn" onClick={() => fijarZoom(1)} disabled={zoom === 1} aria-label={t("parts.zoomReset")}><Icon name="refresh" size={14} /></button>
                </div>
              </div>
            </div>

            <div
              ref={escenario}
              tabIndex={0}
              onKeyDown={teclado}
              aria-label={t("parts.proStageAria")}
              aria-describedby="dsp-ayuda"
              className={`dsp-escenario ${zoom > 1 ? "is-zoom" : ""} ${verSeparado ? "is-separado" : ""}`}
              onPointerDown={abajo} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={arriba} onPointerLeave={arriba}
              onDoubleClick={(e) => {
                if (verSeparado) return;
                const r = (e.currentTarget.firstElementChild as HTMLElement).getBoundingClientRect();
                if (zoom > 1) fijarZoom(1);
                else fijarZoom(2.2, { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
              }}
            >
              <div
                ref={lienzo}
                className={`dsp-lienzo ${vertical ? "is-vertical" : ""}`}
                style={{ aspectRatio: String(marco.ratio), transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
              >
                {verSeparado ? modulos!.map((m, i) => {
                  const desde = ((m.desde - marco.x0) / marco.w) * 100, ancho = ((m.hasta - m.desde) / marco.w) * 100;
                  const desp = (i - (modulos!.length - 1) / 2) * 8;
                  return (
                    <div key={m.nombre.es} className="dsp-modulo" style={{ left: `${desde}%`, width: `${ancho}%`, transform: `translate(${desp}%, ${i % 2 ? -5 : 4}%)` }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={foto.src} alt="" aria-hidden draggable={false} style={{ width: `${(100 / ancho) * (100 / marco.w) * 100}%`, left: `${(-(desde + (marco.x0 / marco.w) * 100) / ancho) * 100}%`, top: marco.img.top, height: marco.img.height }} />
                      <span className="dsp-modulo-tag">{l(m.nombre)}</span>
                    </div>
                  );
                }) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      key={foto.src} src={foto.src} width={foto.ancho} height={foto.alto} draggable={false}
                      alt={t("parts.photosAlt").replace("{view}", l(foto.titulo))}
                      className="dsp-foto" style={marco.img}
                    />
                    {foto.puntos.map((p, i) => {
                      const on = sel === i, ve = pasa(p), cerca = hover === i;
                      const izq = p.x > 62;
                      const pos = marco.p(p);
                      return (
                        <button
                          key={`${foto.id}-${i}`}
                          onClick={(e) => { e.stopPropagation(); if (gesto.current?.movido) return; elegir(actual, on ? null : i); }}
                          onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
                          onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                          aria-pressed={on}
                          aria-label={`${i + 1}. ${l(p.nombre)}`}
                          tabIndex={-1}
                          className={`dsp-pin ${on ? "is-on" : ""} ${ve ? "" : "is-apagado"} ${p.sku && piezas[p.sku]?.active ? "is-venta" : ""}`}
                          style={{ left: `${pos.x}%`, top: `${pos.y}%`, ["--k" as string]: String(1 / zoom) }}
                        >
                          <span className="dsp-pin-n">{i + 1}</span>
                          {(on || cerca) && ve && (
                            <span className={`dsp-pin-tag ${izq ? "is-izq" : ""}`}>{l(p.nombre)}</span>
                          )}
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
            <p id="dsp-ayuda" className="dsp-ayuda">
              <Icon name="info" size={13} />
              <span>{verSeparado ? t("parts.photosSplitNote") : t("parts.proHelp")}</span>
            </p>
          </div>
        </div>

        {/* ── Panel: ficha + lista ── */}
        <aside className="dsp-panel lg:col-span-4">
          <div className={`dsp-ficha ${hoja && punto ? "is-abierta" : ""}`} aria-live="polite">
            {punto ? (
              <Ficha
                punto={punto} n={(sel ?? 0) + 1} pieza={pieza} foto={foto}
                libre={pieza ? stockDe(pieza).libre : 0}
                anadido={anadido}
                onAdd={() => pieza && anadir(pieza)}
                onPrev={() => mover(-1)} onNext={() => mover(1)}
                onClose={() => { setHoja(false); elegir(actual, null); }}
                waHref={waHref(mensajeWa(punto))}
                sistema={nombreSistema(sistemaDe(punto), pieza?.system.name)}
                l={l} t={t}
              />
            ) : (
              <div className="dsp-vacio">
                <span className="dsp-vacio-ico"><Icon name="cubeScan" size={22} /></span>
                <p className="font-display text-base font-extrabold text-navy">{t("parts.pickTitle")}</p>
                <p className="text-xs leading-relaxed text-slate-500">{t("parts.proPickText")}</p>
                <p className="dsp-cifras">
                  <span><b>{total}</b> {t("parts.proPointsTotal")}</span>
                  <span><b>{aLaVenta}</b> {t("parts.proForSale")}</span>
                </p>
              </div>
            )}
          </div>

          <div className="dsp-lista">
            <div className="dsp-buscar">
              <Icon name="search" size={15} />
              <label htmlFor="dsp-q" className="sr-only">{t("parts.proSearch")}</label>
              <input
                id="dsp-q" type="search" value={q} onChange={(e) => setQ(e.target.value)}
                placeholder={t("parts.proSearch")} autoComplete="off" className="dsp-buscar-in"
              />
            </div>
            <div className="dsp-chips" role="group" aria-label={t("parts.family")}>
              <button aria-pressed={sistema === "todos"} onClick={() => setSistema("todos")} className="dsp-chip">{t("parts.proAll")}</button>
              {sistemas.map(([slug, s]) => (
                <button key={slug} aria-pressed={sistema === slug} onClick={() => setSistema(sistema === slug ? "todos" : slug)} className="dsp-chip">
                  {nombreSistema(slug, s.nombre)}
                </button>
              ))}
            </div>
            <p className="dsp-lista-cab">
              {buscando
                ? t("parts.proResults").replace("{n}", String(lista.length))
                : t("parts.proInView").replace("{view}", l(foto.titulo)).replace("{n}", String(lista.length))}
            </p>
            {lista.length === 0 ? (
              <div className="px-3 pb-4 text-sm text-slate-500">
                <p>{t("parts.proNoResults")}</p>
                <button className="btn btn-ghost btn-xs mt-2" onClick={() => { setQ(""); setSistema("todos"); }}>{t("parts.proClear")}</button>
              </div>
            ) : (
              <ol className="dsp-items">
                {lista.map(({ f, i }) => {
                  const p = fotos[f].puntos[i];
                  const pz = p.sku ? piezas[p.sku] : undefined;
                  const on = f === actual && sel === i;
                  return (
                    <li key={`${f}-${i}`}>
                      <button
                        onClick={() => elegir(f, i, { volar: true })}
                        onMouseEnter={() => f === actual && setHover(i)} onMouseLeave={() => setHover(null)}
                        aria-current={on ? "true" : undefined}
                        className={`dsp-item ${on ? "is-on" : ""}`}
                      >
                        <span className="dsp-item-n">{i + 1}</span>
                        <span className="min-w-0 flex-1">
                          <span className="dsp-item-nom">{l(p.nombre)}</span>
                          <span className="dsp-item-meta">
                            {buscando && <span>{l(fotos[f].titulo)}</span>}
                            {pz?.active ? <span className="dsp-item-precio">{money(pz.priceUsd)} USD</span> : <span>{t("parts.proOnRequest")}</span>}
                          </span>
                        </span>
                        <Icon name="chevronRight" size={14} className="shrink-0 text-slate-400" />
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

// Recorte de la foto real centrado en el punto: la pieza "en su sitio".
function Recorte({ foto, x, y }: { foto: FotoDespiece; x: number; y: number }) {
  const k = 2.6;
  const left = 50 - x * k;
  const top = 50 - y * k * (foto.alto / foto.ancho) / 0.75;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={foto.src} alt="" aria-hidden decoding="async" className="dsp-recorte" style={{ width: `${k * 100}%`, left: `${left}%`, top: `${top}%` }} />
  );
}

function Ficha({ punto, n, pieza, foto, libre, anadido, onAdd, onPrev, onNext, onClose, waHref, sistema, l, t }: {
  punto: PuntoFoto; n: number; pieza?: PiezaCatalogo; foto: FotoDespiece; libre: number; anadido: boolean;
  onAdd: () => void; onPrev: () => void; onNext: () => void; onClose: () => void; waHref: string; sistema: string;
  l: (x: { es: string; en: string }) => string; t: (k: string) => string;
}) {
  const venta = !!pieza?.active;
  return (
    <div className="dsp-ficha-in">
      <div className="dsp-ficha-cab">
        <span className="dsp-ficha-n">{n}</span>
        <span className="dsp-ficha-sis">{sistema}</span>
        <span className="ml-auto flex gap-1">
          <button className="dsp-btn" onClick={onPrev} aria-label={t("parts.proPrev")}><Icon name="chevronLeft" size={14} /></button>
          <button className="dsp-btn" onClick={onNext} aria-label={t("parts.proNext")}><Icon name="chevronRight" size={14} /></button>
          <button className="dsp-btn dsp-cerrar" onClick={onClose} aria-label={t("parts.proClose")}><Icon name="close" size={14} /></button>
        </span>
      </div>
      <div className="dsp-ficha-cuerpo">
        <div className="dsp-ficha-img">
          {venta && conFoto(pieza!.image) ? (
            <Image src={pieza!.image!} alt={pieza!.name} fill sizes="(max-width:1024px) 40vw, 160px" className="object-cover" />
          ) : (
            <Recorte foto={foto} x={punto.x} y={punto.y} />
          )}
        </div>
        <div className="min-w-0">
          <h3 className="dsp-ficha-nom">{l(punto.nombre)}</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">{l(punto.nota)}</p>
          {punto.sku && <p className="mt-1 font-mono text-[11px] text-slate-500">{t("parts.ref")} {punto.sku}</p>}
        </div>
      </div>

      {venta ? (
        <>
          <div className="dsp-precio">
            <div>
              <p className="dsp-precio-et">{pieza!.name}</p>
              <p className="font-display text-2xl font-extrabold text-navy">{money(pieza!.priceUsd)} <span className="text-xs font-bold text-slate-500">USD</span></p>
            </div>
            <p className={`text-xs font-bold ${libre > 0 ? "text-emerald-700" : "text-red-700"}`}>
              {libre > 0 ? t("parts.available").replace("{n}", String(libre)) : t("catalog.outStock")}
            </p>
          </div>
          {pieza!.packQty != null && pieza!.packQty > 1 && (
            <p className="mt-2 text-[11px] font-semibold text-[color:var(--color-action-deep)]">{t("parts.packQty").replace("{n}", String(pieza!.packQty))}</p>
          )}
          <button disabled={libre <= 0} onClick={onAdd} className="btn btn-primary mt-3 w-full justify-center disabled:opacity-40">
            <Icon name={anadido ? "check" : "cart"} size={15} /> {t(anadido ? "parts.proAdded" : "parts.addToCart")}
          </button>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Link href={`/producto/${pieza!.slug}`} className="btn btn-ghost btn-xs justify-center">{t("parts.viewProduct")}</Link>
            <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-xs justify-center"><Icon name="whatsapp" size={13} /> WhatsApp</a>
          </div>
        </>
      ) : (
        <div className="mt-3">
          <p className="text-xs leading-relaxed text-slate-600">{t(pieza ? "parts.proNotListed" : "parts.photosNoSku")}</p>
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-3 w-full justify-center">
            <Icon name="whatsapp" size={15} /> {t("parts.photosAsk")}
          </a>
        </div>
      )}
    </div>
  );
}
