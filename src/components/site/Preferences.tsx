"use client";
import { createContext, useCallback, useContext, useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/brand/Icon";
import type { Idioma } from "@/lib/i18n-dict";

export type Tema = "light" | "dark" | "system";
export type { Idioma };

type Ctx = {
  theme: Tema; setTheme: (t: Tema) => void;
  lang: Idioma; setLang: (l: Idioma) => void;
  /** true mientras llega del servidor la página en el idioma nuevo. */
  cambiandoIdioma: boolean;
  t: (key: string) => string;
};
const C = createContext<Ctx | null>(null);
export const usePreferences = () => {
  const c = useContext(C);
  if (!c) throw new Error("PreferencesProvider ausente");
  return c;
};

const aplicarTema = (t: Tema) => {
  const oscuro = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", oscuro);
  document.documentElement.dataset.theme = oscuro ? "dark" : "light";
  document.documentElement.style.colorScheme = oscuro ? "dark" : "light";
};

/**
 * `initialLang` llega del layout raíz ya resuelto desde la cookie, para que el
 * HTML del servidor salga en el idioma del visitante y no cambie al hidratar.
 */
export function PreferencesProvider({
  children,
  initialLang = "es",
  initialTheme = "system",
  dict = {},
}: { children: ReactNode; initialLang?: Idioma; initialTheme?: Tema; dict?: Record<string, string> }) {
  const router = useRouter();
  const [theme, setThemeState] = useState<Tema>(initialTheme);
  const [lang, setLangState] = useState<Idioma>(initialLang);
  const [ready, setReady] = useState(false);
  // El cambio de idioma vuelve a pedir la página al servidor: la transición deja
  // la página usable y el botón muestra que está trabajando desde el clic.
  const [cambiandoIdioma, iniciar] = useTransition();

  // Tras hidratar se revalida contra localStorage: manda lo que el visitante
  // eligió en este navegador si el servidor no lo sabía (cookie borrada, etc.).
  useEffect(() => {
    const t = localStorage.getItem("theme");
    const l = localStorage.getItem("lang");
    if (t === "light" || t === "dark" || t === "system") setThemeState(t);
    if (l === "es" || l === "en") setLangState(l);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    aplicarTema(theme);
    localStorage.setItem("theme", theme);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const alCambiar = () => { if (theme === "system") aplicarTema("system"); };
    mq.addEventListener("change", alCambiar);
    return () => mq.removeEventListener("change", alCambiar);
  }, [theme, ready]);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = lang;
    localStorage.setItem("lang", lang);
    const cookieLang = document.cookie.match(/(?:^|; )lang=(es|en)(?:;|$)/)?.[1];
    if (cookieLang !== lang) {
      document.cookie = `lang=${lang};path=/;max-age=31536000;samesite=lax`;
      iniciar(() => router.refresh());
    }
  }, [lang, ready, router]);

  // Estable: los efectos que dependen de él no deben repetirse en cada render.
  const setTheme = useCallback((t: Tema) => setThemeState(t), []);
  const setLang = (l: Idioma) => {
    setLangState(l);
    document.cookie = `lang=${l};path=/;max-age=31536000;samesite=lax`;
    iniciar(() => router.refresh());
  };
  // El diccionario llega del servidor ya resuelto para el idioma de la petición
  // (con el español de respaldo mezclado). Antes se empaquetaban los dos idiomas
  // enteros en el JavaScript de todas las páginas: ~150 KB que el móvil tenía
  // que evaluar antes de responder. Al cambiar de idioma, router.refresh()
  // trae el diccionario nuevo.
  const t = (key: string) => dict[key] ?? key;
  return <C.Provider value={{ theme, setTheme, lang, setLang, cambiandoIdioma, t }}>{children}</C.Provider>;
}

/**
 * Añade textos al diccionario solo dentro de una sección. Lo usa el panel: sus
 * ~640 textos (adm.*) pesaban 34 KB y viajaban en el HTML de cada página de la
 * tienda, donde nadie los usa.
 */
export function DiccionarioExtra({ dict, children }: { dict: Record<string, string>; children: ReactNode }) {
  const padre = usePreferences();
  const t = (key: string) => dict[key] ?? padre.t(key);
  return <C.Provider value={{ ...padre, t }}>{children}</C.Provider>;
}

const ORDEN: Tema[] = ["light", "dark", "system"];
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme, t } = usePreferences();
  const icono = theme === "dark" ? "moon" : theme === "light" ? "sun" : "monitor";
  const actual = t(`theme.${theme}`);
  return (
    <button
      type="button"
      onClick={() => setTheme(ORDEN[(ORDEN.indexOf(theme) + 1) % ORDEN.length])}
      className="flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition hover:bg-white/10"
      title={`${t("theme.change")}: ${actual}`}
      aria-label={`${t("theme.change")}: ${actual}`}
    >
      <Icon name={icono} size={14} />
      {!compact && <span>{actual}</span>}
    </button>
  );
}

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, cambiandoIdioma, t } = usePreferences();
  return (
    <button
      type="button"
      onClick={() => setLang(lang === "es" ? "en" : "es")}
      className="flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition hover:bg-white/10"
      title={t("lang.change")}
      aria-label={`${t("lang.change")} (${lang.toUpperCase()})`}
      aria-busy={cambiandoIdioma || undefined}
    >
      <Icon name="globe" size={14} className={cambiandoIdioma ? "animate-spin" : undefined} />
      {!compact && <span>{lang.toUpperCase()}</span>}
    </button>
  );
}
