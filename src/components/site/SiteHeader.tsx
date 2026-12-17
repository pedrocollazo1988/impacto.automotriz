"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/brand/Logo";
import Icon from "@/components/brand/Icon";
import { useCart } from "@/components/CartProvider";
import { NAV_PRINCIPAL, NAV_EMPRESA, SITE, telefono, waHref, type Enlace, type Red } from "@/lib/site";
import { LanguageToggle, ThemeToggle, usePreferences } from "@/components/site/Preferences";
import BuscadorPredictivo from "@/components/site/BuscadorPredictivo";
import UserMenu from "@/components/site/UserMenu";
import ZonaChip from "@/components/zona/ZonaChip";

const CLAVE_NAV: Record<string, string> = {
  "/catalogo": "nav.catalogo", "/ofertas": "nav.ofertas", "/marcas-y-modelos": "nav.marcas",
  "/despiece": "nav.despiece", "/blog": "nav.blog", "/blog#suscribirme": "nav.subscribe", "/novedades": "nav.novedades", "/contacto": "nav.contacto",
  "/nosotros": "nav.nosotros", "/testimonios": "nav.testimonios", "/preguntas-frecuentes": "nav.faq",
  "/renta": "nav.renta", "/cuenta": "header.account", "/tiendas": "nav.tiendas",
};

export default function SiteHeader({
  navPrincipal = NAV_PRINCIPAL,
  navEmpresa = NAV_EMPRESA,
  redes = [],
}: {
  navPrincipal?: Enlace[];
  navEmpresa?: Enlace[];
  redes?: Red[];
} = {}) {
  const [open, setOpen] = useState(false);
  const [oculto, setOculto] = useState(false);
  const ultimoY = useRef(0);
  const { t, lang } = usePreferences();
  const tr = (href: string, label: string) => (CLAVE_NAV[href] ? t(CLAVE_NAV[href]) : label);
  const { count, abrirPanel } = useCart();
  const path = usePathname();
  // Un mismo destino no debe aparecer dos veces en el menú móvil.
  const navMovil = Array.from(new Map([
    ...navPrincipal, ...navEmpresa,
    { href: "/renta", label: t("nav.renta") },
    { href: "/cuenta", label: t("header.account") },
  ].map((l) => [l.href, l] as const)).values());
  const navEmpresaUnico = Array.from(new Map(navEmpresa.map((l) => [l.href, l] as const)).values());
  const navPrincipalUnico = Array.from(new Map(navPrincipal.map((l) => [l.href, l] as const)).values());
  // La barra superior solo lleva lo que no está ya en el menú principal: Blog y
  // Novedades salían dos veces, y "Mi cuenta" repetía el botón de usuario.
  const enMenuPrincipal = new Set(navPrincipalUnico.map((l) => l.href));
  const navEmpresaSinRepetir = navEmpresaUnico.filter((l) => !enMenuPrincipal.has(l.href) && !enMenuPrincipal.has(l.href.split("#")[0]) && l.href !== "/cuenta");

  useEffect(() => setOpen(false), [path]);

  // En móvil la cabecera se va al bajar y vuelve al subir. En escritorio se
  // queda fija: allí no roba espacio y sirve de referencia constante.
  useEffect(() => {
    let pendiente = false;
    const alDesplazar = () => {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - ultimoY.current;
        if (open || y < 80 || delta < -6) setOculto(false);
        else if (delta > 6) setOculto(true);
        ultimoY.current = y;
        pendiente = false;
      });
    };
    window.addEventListener("scroll", alDesplazar, { passive: true });
    return () => window.removeEventListener("scroll", alDesplazar);
  }, [open]);

  return (
    <header className={`sticky top-0 z-40 will-change-transform transition-transform duration-300 print:hidden ${oculto ? "-translate-y-full lg:translate-y-0" : "translate-y-0"}`}>
      {/* Barra de utilidad fija: si se ocultaba al bajar, el header cambiaba
          de alto y el contenido daba un salto. */}
      <div className="hidden bg-[color:var(--color-navy-deep)] text-white/75 lg:block">
          <div className="topbar container-x flex h-10 items-center justify-between gap-4 text-xs">
            <p className="flex items-center gap-4">
              <ZonaChip />
              {/* Con el selector de zona la barra no cabe en portátiles: el horario
                  (también en el pie y en Contacto) solo se ve en pantallas anchas. */}
              <span className="hidden items-center gap-1.5 2xl:flex"><Icon name="clock" size={13} /> {lang === "en" ? SITE.horarioEn : SITE.horario}</span>
              {/* El teléfono no se repite aquí: va destacado en la barra blanca («Llámanos»). */}
              <a href={`mailto:${SITE.email}`} className="flex items-center gap-1.5 transition hover:text-white">
                <Icon name="mail" size={13} /> {SITE.email}
              </a>
              {redes.length > 0 && (
                <span className="topbar-redes">
                  {redes.map((r) => (
                    <a key={r.red} href={r.url} target="_blank" rel="noopener me" aria-label={r.nombre} title={r.nombre}>
                      <Icon name={r.red} size={14} />
                    </a>
                  ))}
                </span>
              )}
            </p>
            <nav className="flex items-center gap-4">
              <Link href="/renta" className="flex items-center gap-1.5 font-semibold text-[color:var(--color-emphasis)] transition hover:text-white"><Icon name="truck" size={13} /> {t("nav.renta")}</Link>
              {navEmpresaSinRepetir.map((l) => (
                <Link key={l.href} href={l.href} className="transition hover:text-white">{tr(l.href, l.label)}</Link>
              ))}
              <span className="topbar-prefs"><ThemeToggle /><LanguageToggle /></span>
            </nav>
        </div>
      </div>

      {/* Barra principal: logo a la izquierda y acciones a la derecha. En
          escritorio el buscador baja a la barra oscura del menú. */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="container-x flex items-center gap-2 py-3 sm:gap-5 lg:py-4">
          <Logo size="sm" tagline={false} className="logo-cabecera min-w-0" />

          <form action="/catalogo" role="search" className="relative hidden flex-1 md:block lg:hidden">
            <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <BuscadorPredictivo
              name="q"
              placeholder={t("header.search")}
              aria-label={t("header.searchShort")}
              className="h-11 w-full rounded-full border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none transition focus:border-[color:var(--color-action)] focus:bg-white focus:ring-4 focus:ring-[color:var(--color-action)]/15"
            />
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            {telefono && (
              <a href={`tel:${telefono.replace(/\s/g, "")}`} className="hdr-tel group mr-2 hidden items-center gap-2.5 text-navy lg:flex">
                <span className="hdr-btn"><Icon name="phone" size={18} /></span>
                <span className="flex flex-col leading-tight">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t("header.callUs")}</span>
                  <span className="text-sm font-bold">{telefono}</span>
                </span>
              </a>
            )}
            <span className="hidden md:block lg:hidden"><ZonaChip variante="icono" /></span>
            <Link href="/comparar" aria-label={t("header.compare")} title={t("header.compare")} className="hdr-btn !hidden sm:!grid">
              <Icon name="compare" size={18} />
            </Link>
            <Link href="/cuenta#deseos" aria-label={t("header.wishlist")} title={t("header.wishlist")} className="hdr-btn !hidden sm:!grid">
              <Icon name="heart" size={18} />
            </Link>
            <UserMenu />
            <button type="button" onClick={abrirPanel} title={t("header.cart")} aria-haspopup="dialog" className="hdr-btn hdr-btn-carrito relative">
              <Icon name="cart" size={19} />
              <span className="sr-only">{t("header.cart")}</span>
              <span className="hdr-contador">{count}</span>
            </button>
            <button onClick={() => setOpen((v) => !v)} aria-label={t("header.menu")} aria-expanded={open} className="hdr-btn lg:!hidden">
              <Icon name={open ? "close" : "menu"} size={22} />
            </button>
          </div>
        </div>

        {/* Buscador móvil */}
        <form action="/catalogo" className="container-x flex items-center gap-2 pb-3 md:hidden">
          <ZonaChip variante="movil" />
          <div className="relative min-w-0 flex-1">
            <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <BuscadorPredictivo name="q" placeholder={t("header.searchShort")} aria-label={t("header.searchShort")} className="h-11 w-full rounded-full border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none transition focus:border-[color:var(--color-action)] focus:bg-white focus:ring-4 focus:ring-[color:var(--color-action)]/15" />
          </div>
        </form>
      </div>

      {/* Menú principal en escritorio: barra oscura con enlaces en mayúsculas
          y el buscador a la derecha. */}
      <nav aria-label={t("header.menu")} className="hidden bg-[color:var(--color-navy)] lg:block">
        <div className="container-x flex items-center gap-1">
          {navPrincipalUnico.map((l) => {
            const activo = path === l.href || (l.href !== "/" && path.startsWith(l.href));
            const oferta = l.href === "/ofertas";
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={activo ? "page" : undefined}
                className={`relative flex items-center gap-1.5 border-b-2 px-3 py-3.5 text-[13px] font-bold uppercase tracking-wide transition ${
                  activo ? "border-[color:var(--color-emphasis)] text-white" : "border-transparent text-white/80 hover:text-white"
                }`}
              >
                {oferta && <span aria-hidden className="absolute -top-0.5 left-1/2 -translate-x-1/2 rounded-sm bg-[color:var(--color-emphasis)] px-1 text-[9px] font-extrabold leading-[1.3] text-[#061a3d]">%</span>}
                {tr(l.href, l.label)}
              </Link>
            );
          })}
          {/* WebMCP: el formulario se ofrece como herramienta a los agentes que
              navegan con el navegador del cliente. Solo en este buscador: dos
              herramientas con el mismo nombre se pisarían. */}
          <form
            action="/catalogo"
            role="search"
            className="relative ml-auto w-64 xl:w-72"
            toolname="buscar_piezas"
            tooldescription={t("header.toolDesc")}
          >
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={17} />
            <BuscadorPredictivo
              name="q"
              toolparamdescription={t("header.toolParam")}
              placeholder={t("header.searchShort")}
              aria-label={t("header.searchShort")}
              className="h-10 w-full rounded-full border-0 bg-white pl-10 pr-4 text-sm text-[color:var(--color-ink)] outline-none placeholder:uppercase placeholder:text-xs placeholder:font-semibold placeholder:tracking-wide focus:ring-4 focus:ring-white/25"
            />
          </form>
        </div>
      </nav>

      {/* Menú móvil */}
      <div className={`overflow-y-auto border-t border-slate-200/70 bg-white transition-[max-height,opacity] duration-300 lg:hidden ${open ? "max-h-[calc(100vh-8rem)] opacity-100" : "max-h-0 overflow-hidden opacity-0"}`}>
        <div className="container-x flex items-center justify-between border-b border-slate-100 py-2 text-slate-700">
          <span className="text-xs font-semibold text-slate-500">{t("chrome.themeLang")}</span>
          <div className="flex items-center gap-1"><ThemeToggle /><LanguageToggle /></div>
        </div>
        <nav className="container-x flex flex-col py-2">
          {navMovil.map((l) => (
            <Link key={l.href} href={l.href} className="flex min-h-12 items-center justify-between rounded-lg px-2 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-navy">
              {tr(l.href, l.label)}<Icon name="chevronRight" size={16} className="text-slate-400" />
            </Link>
          ))}
          <ZonaChip variante="lista" />
          <div className="mt-2 border-t border-slate-100 pt-2"><UserMenu variante="lista" /></div>
          <a href={waHref(t("chrome.waMessage"))} target="_blank" rel="noopener" className="mt-1 flex min-h-12 items-center gap-2 rounded-lg px-2 py-3 text-sm font-semibold text-emerald-700 hover:bg-emerald-50">
            <Icon name="whatsapp" size={18} /> {t("chrome.waConsult")}
          </a>
        </nav>
      </div>
    </header>
  );
}
