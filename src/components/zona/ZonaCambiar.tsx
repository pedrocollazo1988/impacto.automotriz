"use client";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";
import { useZona } from "./ZonaProvider";

/** Botón que abre el selector de zona desde páginas de servidor. */
export default function ZonaCambiar({ etiqueta, className = "btn btn-ghost btn-sm" }: { etiqueta?: string; className?: string }) {
  const { t } = usePreferences();
  const { zona, abrir } = useZona();
  return (
    <button type="button" onClick={abrir} aria-haspopup="dialog" className={className}>
      <Icon name="pin" size={15} /> {etiqueta ?? (zona ? t("zona.change") : t("zona.choose"))}
    </button>
  );
}
