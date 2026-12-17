"use client";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";
import { useZona } from "./ZonaProvider";

// Botón «Tu zona: Artemisa» de la cabecera. Sin tiendas creadas no se enseña:
// elegir zona no cambiaría nada.
export default function ZonaChip({ variante = "barra" }: { variante?: "barra" | "movil" | "lista" | "icono" }) {
  const { t } = usePreferences();
  const { zona, tiendas, abrir } = useZona();
  if (!tiendas.length) return null;
  const lugar = zona ? zona.municipalityName : t("zona.choose");
  if (variante === "icono") {
    return (
      <button type="button" onClick={abrir} aria-haspopup="dialog" className="hdr-btn relative"
        title={zona ? `${t("zona.yourZone")}: ${zona.municipalityName}, ${zona.provinceName}` : t("zona.choose")}
        aria-label={zona ? `${t("zona.yourZone")}: ${zona.municipalityName}, ${zona.provinceName}` : t("zona.choose")}>
        <Icon name="pin" size={18} />
        {zona && <span aria-hidden className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-[color:var(--color-emphasis)] ring-2 ring-white" />}
      </button>
    );
  }
  if (variante === "lista") {
    return (
      <button type="button" onClick={abrir} className="flex min-h-12 w-full items-center gap-2 rounded-lg px-2 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-navy">
        <Icon name="pin" size={18} className="text-[color:var(--color-action)]" />
        <span className="flex-1">{zona ? `${t("zona.yourZone")}: ${zona.municipalityName}, ${zona.provinceName}` : t("zona.choose")}</span>
        <Icon name="chevronRight" size={16} className="text-slate-400" />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={abrir}
      aria-haspopup="dialog"
      title={zona ? `${zona.municipalityName}, ${zona.provinceName}` : t("zona.choose")}
      className={variante === "movil" ? "zona-chip-movil" : "zona-chip"}
    >
      <Icon name="pin" size={variante === "movil" ? 15 : 13} />
      <span className="truncate">
        {variante === "barra" && <span className="opacity-70">{t("zona.yourZone")}: </span>}
        <strong>{lugar}</strong>
      </span>
      <Icon name="chevronDown" size={12} />
    </button>
  );
}
