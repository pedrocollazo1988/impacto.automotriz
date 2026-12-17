"use client";
import { usd } from "@/lib/dinero";
import { useEffect, useId, useRef, useState, type InputHTMLAttributes } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";

type Producto = { slug: string; sku: string; nombre: string; marca: string | null; precio: number; antes: number | null; foto: string | null; stock: number };
type Categoria = { slug: string; nombre: string; n: number };
type Resultado = { productos: Producto[]; categorias: Categoria[]; total: number };

/**
 * Campo de búsqueda con sugerencias al escribir (búsqueda predictiva): a
 * partir de dos letras despliega las primeras piezas con foto y precio y las
 * categorías que coinciden. Sigue siendo el <input name="q"> del formulario de
 * siempre: Intro sin elegir nada envía a /catalogo?q=… como antes.
 */
export default function BuscadorPredictivo(props: InputHTMLAttributes<HTMLInputElement> & Record<string, unknown>) {
  const { t } = usePreferences();
  const router = useRouter();
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Resultado | null>(null);
  const [cargando, setCargando] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);

  // Pedido con retardo corto: no se consulta en cada tecla.
  useEffect(() => {
    const termino = q.trim();
    if (termino.length < 2) { setRes(null); setCargando(false); return; }
    setCargando(true);
    const control = new AbortController();
    const h = window.setTimeout(() => {
      fetch(`/api/products/buscar?q=${encodeURIComponent(termino)}`, { signal: control.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: Resultado | null) => { setRes(d); setActivo(-1); })
        .catch(() => {})
        .finally(() => setCargando(false));
    }, 220);
    return () => { window.clearTimeout(h); control.abort(); };
  }, [q]);

  // Clic fuera: se recoge.
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierto]);

  const enlaces = [
    ...(res?.productos.map((p) => `/producto/${p.slug}`) ?? []),
    ...(res?.categorias.map((c) => `/catalogo?categoria=${c.slug}`) ?? []),
  ];
  const visible = abierto && q.trim().length >= 2;
  const todos = `/catalogo?q=${encodeURIComponent(q.trim())}`;

  const teclas = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") { setAbierto(false); return; }
    if (!visible || !enlaces.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActivo((a) => (a + 1) % enlaces.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActivo((a) => (a <= 0 ? enlaces.length - 1 : a - 1)); }
    else if (e.key === "Enter" && activo >= 0) { e.preventDefault(); setAbierto(false); router.push(enlaces[activo]); }
  };

  const { className, ...resto } = props;
  const nProd = res?.productos.length ?? 0;
  return (
    <div ref={caja} className="buscador-predictivo">
      <input
        {...resto}
        name="q"
        autoComplete="off"
        value={q}
        onChange={(e) => { setQ(e.target.value); setAbierto(true); }}
        onFocus={() => setAbierto(true)}
        onKeyDown={teclas}
        role="combobox"
        aria-expanded={visible}
        aria-controls={`${id}-lista`}
        aria-autocomplete="list"
        aria-activedescendant={activo >= 0 ? `${id}-op-${activo}` : undefined}
        className={className as string | undefined}
      />
      {visible && (
        <div id={`${id}-lista`} role="listbox" className="bp-panel">
          {cargando && !res && <p className="flex items-center gap-2 px-4 py-3 text-sm text-slate-500"><Icon name="spinner" size={16} className="animate-spin" /> {t("search.loading")}</p>}
          {res && res.total === 0 && res.categorias.length === 0 && !cargando && (
            <p className="px-4 py-3 text-sm text-slate-500">{t("search.none").replace("{q}", q.trim())}</p>
          )}
          {res && res.categorias.length > 0 && (
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="bp-titulo">{t("search.categories")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {res.categorias.map((c, i) => (
                  <Link key={c.slug} id={`${id}-op-${nProd + i}`} role="option" aria-selected={activo === nProd + i} href={`/catalogo?categoria=${c.slug}`} onClick={() => setAbierto(false)}
                    className={`chip !text-xs ${activo === nProd + i ? "ring-2 ring-[color:var(--color-emphasis)]" : ""}`}>
                    {c.nombre} <span className="text-slate-400">{c.n}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
          {res && nProd > 0 && (
            <div className="py-2">
              <p className="bp-titulo px-4 pb-1">{t("search.products")}</p>
              {res.productos.map((p, i) => (
                <Link key={p.slug} id={`${id}-op-${i}`} role="option" aria-selected={activo === i} href={`/producto/${p.slug}`} onClick={() => setAbierto(false)}
                  className={`bp-item ${activo === i ? "bp-item-activo" : ""}`}>
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[color:var(--color-canvas)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.foto || "/placeholder.svg"} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    {p.marca && <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">{p.marca}</span>}
                    <span className="line-clamp-2 text-sm font-semibold text-navy">{p.nombre}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    {p.antes && <s className="block text-[11px] text-slate-400">{usd(p.antes)}</s>}
                    <span className={`font-display text-sm font-extrabold ${p.antes ? "text-[color:var(--color-emphasis-ink)]" : "text-navy"}`}>{usd(p.precio)}</span>
                    {p.stock <= 0 && <span className="block text-[10px] font-semibold text-red-600">{t("search.outOfStock")}</span>}
                  </span>
                </Link>
              ))}
            </div>
          )}
          {res && res.total > 0 && (
            <Link href={todos} onClick={() => setAbierto(false)} className="bp-todos">
              {t("search.all").replace("{n}", String(res.total))} <Icon name="arrowRight" size={14} />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
