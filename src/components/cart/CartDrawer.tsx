"use client";
import { usd } from "@/lib/dinero";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCart, type CartItem } from "@/components/CartProvider";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";
import { nombreProducto } from "@/lib/datos-i18n";
import { useCartPrices } from "@/components/cart/useCartPrices";

/**
 * Carrito en panel lateral (pedido de Pedro, dic 2026): sale desde la derecha
 * y se recoge, para gestionar el carrito sin salir de la página. Va en un
 * portal al <body> porque la cabecera usa transform. La página /carrito sigue
 * existiendo para la vista completa y los enlaces directos.
 */
export default function CartDrawer({ envioGratisDesde = null }: { envioGratisDesde?: number | null }) {
  const { items, count, setQty, remove, clear, panel, abrirPanel, cerrarPanel, ready, ultimo } = useCart();
  const { t, lang } = usePreferences();
  const tt = (key: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((txt, [k, v]) => txt.replace(`{${k}}`, String(v)), t(key));
  const path = usePathname();
  const caja = useRef<HTMLDivElement>(null);
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  // Los precios se piden también cuando el carrito cambia con el panel
  // cerrado (al añadir): así el panel se abre ya con todo y no parpadea.
  const [cambio, setCambio] = useState(false);
  const primera = useRef(true);
  useEffect(() => { if (!ready) return; if (primera.current) { primera.current = false; return; } setCambio(true); }, [items, ready]);
  const { data, loading, failed } = useCartPrices(items, panel || cambio);

  // Al navegar (p. ej. a una ficha o al checkout) el panel se recoge.
  useEffect(() => { cerrarPanel(); }, [path]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!panel) return;
    const previo = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { cerrarPanel(); return; }
      // El foco no se escapa del panel mientras está abierto.
      if (e.key !== "Tab" || !caja.current) return;
      const f = caja.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      if (!f.length) return;
      const [primero, ultimo] = [f[0], f[f.length - 1]];
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    };
    document.addEventListener("keydown", tecla);
    const id = window.setTimeout(() => caja.current?.querySelector<HTMLElement>("[data-cerrar]")?.focus(), 60);
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", tecla);
      previo?.focus?.();
    };
  }, [panel, cerrarPanel]);

  if (!montado) return null;

  const filas = items.map((item) => ({
    key: `${item.productId}-${item.variantId ?? 0}`,
    item,
    line: data?.lines.find((l) => l.productId === item.productId && (l.variantId ?? null) === (item.variantId ?? null)) ?? null,
  }));
  const quitar = (item: CartItem) => (
    <button onClick={() => remove(item.productId, item.variantId)} aria-label={t("cart.remove")} title={t("cart.remove")}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600">
      <Icon name="trash" size={16} />
    </button>
  );

  return createPortal(
    <div className="print:hidden">
      <div onClick={cerrarPanel} aria-hidden
        className={`fixed inset-0 z-[65] bg-[rgb(6_24_51_/_0.5)] backdrop-blur-[2px] transition-opacity duration-300 motion-reduce:transition-none ${panel ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <div className={`fixed inset-y-0 right-0 z-[66] w-full max-w-[420px] transition-transform duration-300 ease-out motion-reduce:transition-none ${panel ? "translate-x-0" : "translate-x-full"}`}>
      {/* Pestaña naranja en el borde derecho: con el panel recogido lo saca
          (con el número de piezas); con el panel abierto lo vuelve a recoger. */}
      {(panel || count > 0) && (
        <button type="button" onClick={panel ? cerrarPanel : abrirPanel}
          tabIndex={panel ? -1 : 0} aria-hidden={panel || undefined}
          aria-label={panel ? undefined : `${t("header.cart")}, ${count}`} title={panel ? t("gallery.close") : t("header.cart")}
          className="absolute -left-10 top-[68%] hidden w-10 flex-col items-center gap-1.5 rounded-l-xl bg-[color:var(--color-emphasis)] py-3 text-[#061a3d] shadow-[-8px_8px_24px_-10px_rgba(2,27,72,0.5)] transition hover:bg-[color:var(--color-emphasis-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-navy)] sm:flex">
          <Icon name={panel ? "chevronRight" : "cart"} size={19} />
          {!panel && <span className="text-xs font-extrabold leading-none">{count}</span>}
          {!panel && <Icon name="chevronLeft" size={14} />}
        </button>
      )}
      <aside ref={caja} role="dialog" aria-modal="true" aria-label={t("cart.title")} aria-hidden={!panel} inert={!panel}
        className={`flex h-full flex-col bg-white ${panel ? "shadow-[-24px_0_60px_-20px_rgba(2,27,72,0.45)]" : ""}`}>
        <header className="panel-cabecera flex items-center gap-3 px-5 py-4">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[color:var(--color-emphasis)] text-[#061a3d]"><Icon name="cart" size={20} /></span>
          <h2 className="panel-titulo flex-1">
            {t("cart.title")} {count > 0 && <span className="panel-num">({count})</span>}
          </h2>
          <button data-cerrar onClick={cerrarPanel} aria-label={t("gallery.close")} className="panel-cerrar">
            <Icon name="close" size={20} />
          </button>
        </header>

        {ready && !items.length ? (
          <div className="grid flex-1 place-items-center p-8 text-center">
            <div>
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Icon name="cart" size={30} /></span>
              <p className="mt-4 font-display text-lg font-bold text-navy">{t("cart.empty")}</p>
              <p className="mt-1 text-sm text-slate-500">{t("cart.emptyHint")}</p>
              <Link href="/catalogo" onClick={cerrarPanel} className="btn btn-primary mt-5"><Icon name="grid" size={18} /> {t("cart.viewCatalog")}</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4">
              {ultimo && (() => {
                const l = data?.lines.find((x) => x.productId === ultimo.productId && (x.variantId ?? null) === ultimo.variantId);
                return (
                  <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-800">
                    <Icon name="check" size={18} className="shrink-0" />
                    <span className="min-w-0">{t("cart.addedTitle")}{l?.name ? <span className="block truncate text-xs font-medium">{nombreProducto({ slug: l.slug ?? "", name: l.name, nameEn: l.nameEn }, lang)}</span> : null}</span>
                  </p>
                );
              })()}
              {failed && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{t("cart.priceError")}</p>}
              {filas.map(({ key, item, line }) => {
                // Mientras llega el precio, una fila neutra: el aviso en amarillo
                // salía y se iba enseguida al añadir (Pedro, dic 2026).
                if (!line && (loading || !data) && !failed) return (
                  <div key={key} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3" aria-busy="true">
                    <span className="h-16 w-16 shrink-0 animate-pulse rounded-lg bg-slate-100" />
                    <div className="flex-1 space-y-2">
                      <span className="block h-3.5 w-3/4 animate-pulse rounded bg-slate-100" />
                      <span className="block h-3.5 w-1/3 animate-pulse rounded bg-slate-100" />
                    </div>
                  </div>
                );
                if (!line || !line.disponible) return (
                  <div key={key} className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700"><Icon name="info" size={20} /></span>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="font-semibold text-slate-700">{line?.name ? nombreProducto({ slug: line.slug ?? "", name: line.name, nameEn: line.nameEn }, lang) : t("cart.unavailable")}</p>
                      <p className="text-xs text-slate-500">{line ? t("cart.unavailable") : tt("cart.unavailableRef", { id: item.productId })} · × {item.qty}</p>
                    </div>
                    {quitar(item)}
                  </div>
                );
                const qty = item.qty;
                const nombre = nombreProducto({ slug: line.slug ?? "", name: line.name ?? "", nameEn: line.nameEn }, lang);
                return (
                  <div key={key} className={`flex gap-3 rounded-xl border p-3 transition-colors ${ultimo && ultimo.productId === item.productId && ultimo.variantId === (item.variantId ?? null) ? "border-emerald-300" : "border-slate-200"}`}>
                    {line.image ? (
                      <Image src={line.image} alt={nombre} width={64} height={64} sizes="64px" className="h-16 w-16 shrink-0 rounded-lg bg-slate-100 object-cover" unoptimized={line.image.endsWith(".svg")} />
                    ) : (
                      <span className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400"><Icon name="box" size={22} /></span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-2">
                        <Link href={`/producto/${line.slug}`} onClick={cerrarPanel} className="line-clamp-2 flex-1 text-sm font-semibold text-slate-800 hover:text-navy">{nombre}</Link>
                        {quitar(item)}
                      </div>
                      {qty > line.stock && <p className="mt-0.5 text-xs font-medium text-red-600">{tt("cart.onlyLeft", { n: line.stock })}</p>}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center rounded-lg border border-slate-200">
                          <button aria-label={t("cart2.qtyLess")} disabled={qty <= 1} onClick={() => setQty(line.productId, qty - 1, line.variantId, line.stock)} className="grid h-8 w-8 place-items-center text-slate-500 hover:text-navy disabled:opacity-30"><Icon name="minus" size={14} /></button>
                          <span className="grid h-8 w-9 place-items-center border-x border-slate-200 text-sm font-semibold" aria-live="polite">{qty}</span>
                          <button aria-label={t("cart2.qtyMore")} disabled={qty >= line.stock} onClick={() => setQty(line.productId, qty + 1, line.variantId, line.stock)} className="grid h-8 w-8 place-items-center text-slate-500 hover:text-navy disabled:cursor-not-allowed disabled:opacity-30"><Icon name="plus" size={14} /></button>
                        </div>
                        <p className="font-display text-sm font-extrabold text-navy">{usd((line.unitUsd * qty))} <span className="text-[10px] font-bold text-slate-400">USD</span></p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <footer className="border-t border-slate-200 px-5 py-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-slate-500">{t("cart.subtotal")}</span>
                <span className="font-display text-xl font-extrabold text-navy">{data ? usd(data.subtotalUsd) : "…"} <span className="text-xs font-bold text-slate-400">USD</span></span>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{t("cart.shipping")}: {t("cart.calcAtCheckout")}</p>
              {envioGratisDesde && data && (() => {
                // Barra de envío gratis: cuánto falta para el umbral más bajo.
                const falta = Math.max(0, envioGratisDesde - data.subtotalUsd);
                const pct = Math.min(100, Math.round((data.subtotalUsd / envioGratisDesde) * 100));
                return (
                  <div className="envio-gratis mt-3 rounded-xl bg-slate-50 p-3">
                    <p className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                      <Icon name="truck" size={15} className="shrink-0 text-[color:var(--color-action-deep)]" />
                      {falta > 0 ? tt("cart.freeShipLeft", { n: usd(falta) }) : t("cart.freeShipDone")}
                    </p>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                      <div className="envio-gratis-barra h-full rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-400">{tt("cart.freeShipNote", { n: usd(envioGratisDesde) })}</p>
                  </div>
                );
              })()}
              {data && !data.allOk ? (
                <p className="mt-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-700">{t("cart.adjust")}</p>
              ) : (
                  <Link href="/checkout" onClick={cerrarPanel} aria-disabled={!data}
                    className={`btn btn-emphasis mt-3 w-full ${data ? "" : "pointer-events-none opacity-50"}`}>
                    <Icon name="check" size={18} /> {t("cart.checkout")}
                  </Link>
              )}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link href="/carrito" onClick={cerrarPanel} className="btn btn-ghost !px-3">{t("cart.viewFull")}</Link>
                <button onClick={cerrarPanel} className="btn btn-ghost !px-3">{t("cart.keepShopping")}</button>
              </div>
              <button onClick={clear} className="mt-3 w-full text-center text-xs font-semibold text-slate-400 underline-offset-2 hover:text-red-600 hover:underline">{t("cart.clear")}</button>
            </footer>
          </>
        )}
      </aside>
      </div>
    </div>,
    document.body,
  );
}
