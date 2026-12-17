"use client";
import { useState } from "react";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";

/** Botones para compartir la ficha: WhatsApp (lo más usado en Cuba), Facebook,
 *  correo y copiar el enlace. En el móvil, «Compartir» abre el menú del sistema. */
export default function Compartir({ url, nombre }: { url: string; nombre: string }) {
  const { t } = usePreferences();
  const [copiado, setCopiado] = useState(false);
  const texto = `${nombre} · ${url}`;
  const copiar = async () => {
    try {
      if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: nombre, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1800);
    } catch {}
  };
  const redes = [
    { nombre: "WhatsApp", icono: "whatsapp", href: `https://wa.me/?text=${encodeURIComponent(texto)}` },
    { nombre: "Facebook", icono: "facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}` },
    { nombre: t("share.email"), icono: "mail", href: `mailto:?subject=${encodeURIComponent(nombre)}&body=${encodeURIComponent(url)}` },
  ];
  return (
    <div className="compartir inline-flex flex-wrap items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-4 pr-1.5">
      <span className="text-xs font-bold uppercase tracking-wide text-slate-500">{t("share.label")}</span>
      {redes.map((r) => (
        <a key={r.icono} href={r.href} target="_blank" rel="noopener" aria-label={t("share.on").replace("{net}", r.nombre)} title={r.nombre} className="compartir-btn">
          <Icon name={r.icono} size={16} />
        </a>
      ))}
      <button type="button" onClick={copiar} aria-label={t("share.copy")} title={t("share.copy")} className="compartir-btn">
        <Icon name={copiado ? "check" : "link"} size={16} />
      </button>
      <span role="status" className="sr-only">{copiado ? t("share.copied") : ""}</span>
    </div>
  );
}
