"use client";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";
import { guardarConsentimiento, leerConsentimiento, useConsentimiento } from "@/lib/consentimiento";

/**
 * Mapa de Google incrustado que solo se carga con permiso para «Mapas» en el
 * aviso de cookies. Mientras tanto enseña un recuadro con un botón para
 * cargarlo y un enlace para abrirlo en Google Maps sin incrustarlo.
 */
export default function MapaConsentido({ src, titulo, enlace, className = "absolute inset-0 h-full w-full border-0" }: { src: string; titulo: string; enlace: string; className?: string }) {
  const { t } = usePreferences();
  const { listo, c } = useConsentimiento();

  if (listo && c?.mapas) {
    return <iframe title={titulo} src={src} className={className} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />;
  }

  const permitir = () => {
    const actual = leerConsentimiento();
    guardarConsentimiento({ analitica: actual?.analitica ?? false, mapas: true });
  };

  return (
    <div className={`mapa-bloqueado ${className}`} role="group" aria-label={titulo}>
      <Icon name="pin" size={28} className="text-[color:var(--color-emphasis)]" />
      <p className="max-w-xs text-sm leading-relaxed">{t("cookies.mapBlocked")}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-primary min-h-10" onClick={permitir} disabled={!listo}>{t("cookies.mapLoad")}</button>
        <a href={enlace} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mapa-bloqueado-enlace min-h-10">{t("cookies.mapOpen")}</a>
      </div>
    </div>
  );
}
