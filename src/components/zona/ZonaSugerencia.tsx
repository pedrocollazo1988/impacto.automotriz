"use client";
import { useEffect, useState } from "react";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";
import ZonaForm from "./ZonaForm";
import { useZona } from "./ZonaProvider";

const CLAVE = "ia_zona_omitida";
const DIAS = 7;

// Sugerencia de la portada: si el visitante aún no eligió zona, a los pocos
// segundos aparece una tarjeta para escoger provincia y municipio. No bloquea
// la página; «Ahora no» la calla una semana en este navegador.
export default function ZonaSugerencia() {
  const { t } = usePreferences();
  const { zona, tiendas, abierto } = useZona();
  const [visible, setVisible] = useState(false);
  const [sobreCookies, setSobreCookies] = useState(false);

  useEffect(() => {
    if (zona || !tiendas.length) return;
    let omitida = 0;
    try { omitida = Number(localStorage.getItem(CLAVE)) || 0; } catch { /* modo privado */ }
    if (Date.now() - omitida < DIAS * 86400_000) return;
    // Espera a que termine la intro del logo y a que la portada se asiente.
    const espera = document.documentElement.hasAttribute("data-sin-intro") ? 1800 : 3200;
    const id = window.setTimeout(() => {
      try { setSobreCookies(localStorage.getItem("cookie-consent") === null); } catch { /* sin almacenamiento */ }
      setVisible(true);
    }, espera);
    return () => window.clearTimeout(id);
  }, [zona, tiendas.length]);

  if (!visible || zona || abierto) return null;
  const omitir = () => {
    try { localStorage.setItem(CLAVE, String(Date.now())); } catch { /* sin almacenamiento */ }
    setVisible(false);
  };
  return (
    <aside className={`zona-sugerencia ${sobreCookies ? "zona-sugerencia-alta" : ""}`} role="dialog" aria-modal="false" aria-labelledby="zona-sug-titulo">
      <div className="zona-cabeza">
        <span className="zona-icono" aria-hidden><Icon name="pin" size={18} /></span>
        <div className="min-w-0">
          <h2 id="zona-sug-titulo" className="font-display text-base font-extrabold leading-tight text-white">{t("zona.suggestTitle")}</h2>
          <p className="mt-0.5 text-[13px] leading-snug text-white/75">{t("zona.suggestText")}</p>
        </div>
        <button type="button" onClick={omitir} className="zona-cerrar" aria-label={t("zona.notNow")}><Icon name="close" size={16} /></button>
      </div>
      <div className="p-4">
        <ZonaForm compacto onDone={() => setVisible(false)} />
        <button type="button" onClick={omitir} className="mt-1 w-full text-center text-xs font-semibold text-slate-500 underline-offset-2 hover:underline">{t("zona.notNow")}</button>
      </div>
    </aside>
  );
}
