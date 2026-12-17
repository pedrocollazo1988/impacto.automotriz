"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Icon from "@/components/brand/Icon";
import Logo from "@/components/brand/Logo";
import LogoutAdmin from "@/app/admin/(panel)/LogoutAdmin";
import AdminThemeSwitch from "@/components/admin/AdminThemeSwitch";
import { LanguageToggle, usePreferences } from "@/components/site/Preferences";
import { normalizar } from "@/lib/admin-sort";
import { useAdmT } from "./useAdmT";

export type NavLink = { href: string; label: string; icon: string; exact?: boolean; hint?: string };
export type NavGroup = { label: string; links: NavLink[] };

const ROL: Record<string, string> = { ADMIN: "adm.equipo.roleAdminShort", MANAGER: "adm.equipo.roleManagerShort", SALES: "adm.equipo.roleSalesShort", WAREHOUSE: "adm.equipo.roleWarehouseShort" };

export default function AdminShell({ groups, userName, role, children }: { groups: NavGroup[]; userName: string; role: string; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { t } = usePreferences();
  const { tx } = useAdmT();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const buscador = useRef<HTMLInputElement>(null);
  useEffect(() => { setOpen(false); setQ(""); }, [path]);

  // «/» o Ctrl+K llevan al buscador del menú, como en los paneles profesionales.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const escribiendo = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !escribiendo)) {
        e.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => buscador.current?.focus());
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, []);

  const links = groups.flatMap((g) => g.links);
  const isActive = (l: NavLink) => (l.exact ? path === l.href : path === l.href || path.startsWith(l.href + "/"));
  const current = [...links].sort((a, b) => b.href.length - a.href.length).find(isActive);
  const grupoActual = current && current.href !== "/admin" ? groups.find((g) => g.links.includes(current)) : undefined;
  const initials = userName.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";

  const filtrados = useMemo(() => {
    const nq = normalizar(q).trim();
    if (!nq) return groups;
    return groups
      .map((g) => ({ ...g, links: g.links.filter((l) => normalizar(`${l.label} ${l.hint ?? ""} ${g.label}`).includes(nq)) }))
      .filter((g) => g.links.length);
  }, [groups, q]);

  return (
    <div className="adm-shell">
      <a href="#adm-main" className="adm-skip">{tx("sh.skip")}</a>
      {open && <div className="adm-scrim lg:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <aside className="adm-sidebar" data-open={open} aria-label={t("adm.shell.nav")}>
        <div className="adm-sidebar-brand flex-col items-start gap-1">
          <Logo variant="light" size="sm" href="/admin" tagline={false} className="[&_.font-display]:text-[12px] [&_.font-display]:tracking-tight" />
          <span className="pl-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/50">{t("adm.shell.tagline")}</span>
        </div>
        <div className="adm-navsearch">
          <Icon name="search" size={14} />
          <input
            ref={buscador}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const primero = filtrados[0]?.links[0];
                if (primero) router.push(primero.href);
              }
              if (e.key === "Escape") { setQ(""); e.currentTarget.blur(); }
            }}
            placeholder={tx("sh.find")}
            aria-label={tx("sh.find")}
          />
          <kbd className="hidden lg:inline">/</kbd>
        </div>
        <nav className="adm-nav">
          {filtrados.map((g) => (
            <div key={g.label} className="adm-navgroup">
              <p className="adm-navgroup-title">{g.label}</p>
              {g.links.map((l) => (
                <Link key={l.href} href={l.href} className="adm-navlink" aria-current={l === current ? "page" : undefined} title={l.hint}>
                  <Icon name={l.icon} size={17} /> {l.label}
                </Link>
              ))}
            </div>
          ))}
          {!filtrados.length && <p className="px-3 py-2 text-sm text-white/60">{tx("sh.findNone")}</p>}
        </nav>
        <div className="adm-sidebar-prefs lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white/60">{tx("sh.prefs")}</span>
            <div className="rounded-xl border border-white/15 bg-white/10 p-0.5 [&>button]:h-8 [&>button]:min-h-8">
              <LanguageToggle />
            </div>
          </div>
          <AdminThemeSwitch className="flex w-full justify-between [&>button]:flex-1 [&>button]:justify-center" />
        </div>
        <div className="adm-user">
          <span className="adm-avatar">{initials}</span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-sm font-semibold">{userName}</span>
            <span className="text-[11px] uppercase tracking-wider text-white/55">{ROL[role] ? t(ROL[role]) : role}</span>
          </span>
        </div>
      </aside>

      <div className="adm-content">
        <header className="adm-topbar">
          <button className="btn btn-ghost btn-sm lg:hidden" onClick={() => setOpen((v) => !v)} aria-label={t("adm.shell.openMenu")} aria-expanded={open}>
            <Icon name={open ? "close" : "menu"} size={18} />
          </button>
          <span className="truncate font-display text-sm font-bold text-navy lg:hidden">{current?.label ?? t("adm.shell.title")}</span>
          <nav aria-label={tx("sh.crumbs")} className="hidden min-w-0 items-center gap-1.5 text-sm lg:flex">
            <Link href="/admin" className="text-slate-500 hover:text-navy"><Icon name="home" size={15} /><span className="sr-only">{t("adm.shell.title")}</span></Link>
            {grupoActual && <><Icon name="chevronRight" size={13} className="text-slate-300" /><span className="text-slate-500">{grupoActual.label}</span></>}
            <Icon name="chevronRight" size={13} className="text-slate-300" />
            <span className="truncate font-display font-bold text-navy" aria-current="page">{current?.label ?? t("adm.shell.title")}</span>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <div className="hidden items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-slate-600 sm:flex [&>button]:h-8 [&>button]:min-h-8">
              <LanguageToggle />
            </div>
            <AdminThemeSwitch className="hidden sm:flex" />
            <Link href="/" target="_blank" rel="noopener" className="btn btn-ghost btn-sm" title={t("adm.shell.viewStore")} aria-label={t("adm.shell.viewStore")}>
              <Icon name="external" size={15} /> <span className="hidden sm:inline">{t("adm.shell.viewStore")}</span>
            </Link>
            <LogoutAdmin />
          </div>
        </header>
        <main id="adm-main" className="adm-main">{children}</main>
      </div>
    </div>
  );
}
