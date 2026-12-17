"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import Icon from "@/components/brand/Icon";
import SubscribeForm from "@/components/site/SubscribeForm";
import { usePreferences } from "@/components/site/Preferences";
import { useConsentimiento } from "@/lib/consentimiento";

const CLAVE = "ia_boletin_visto";
const DIAS = 30;
const ESPERA_MS = 15_000;
// Donde el cliente está comprando o identificándose, la ventana estorba.
const RUTAS_SIN_VENTANA = ["/checkout", "/carrito", "/pedido", "/cuenta", "/rastrear-pedido"];

/**
 * Ventana de suscripción al boletín (como la «¿Nuevo por aquí?» de las tiendas
 * de referencia). Sale una vez por visitante, a los 15 s o al intentar salir de
 * la página con el ratón; cerrarla la calla 30 días. Se enciende y se edita en
 * el panel (Contenido → «Blog · ventana de suscripción»).
 */
export default function VentanaBoletin({ eyebrow, title, texto }: { eyebrow: string; title: string; texto: string }) {
  const { t } = usePreferences();
  const path = usePathname();
  const [abierta, setAbierta] = useState(false);
  // No se junta con el aviso de cookies: espera a que la persona decida.
  const { listo, c } = useConsentimiento();
  const decidido = listo && !!c;

  useEffect(() => {
    if (!decidido) return;
    if (RUTAS_SIN_VENTANA.some((r) => path.startsWith(r))) return;
    try {
      const visto = Number(localStorage.getItem(CLAVE) || 0);
      if (visto && Date.now() - visto < DIAS * 86_400_000) return;
    } catch { return; }
    const mostrar = () => setAbierta(true);
    const h = window.setTimeout(mostrar, ESPERA_MS);
    // Intención de salida en escritorio: el ratón sale por arriba de la ventana.
    const salida = (e: MouseEvent) => { if (e.clientY <= 0 && !e.relatedTarget) mostrar(); };
    document.addEventListener("mouseout", salida);
    return () => { window.clearTimeout(h); document.removeEventListener("mouseout", salida); };
  }, [path, decidido]);

  const cerrar = () => {
    setAbierta(false);
    try { localStorage.setItem(CLAVE, String(Date.now())); } catch {}
  };

  useEffect(() => {
    if (!abierta) return;
    try { localStorage.setItem(CLAVE, String(Date.now())); } catch {}
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierta(false); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [abierta]);

  if (!abierta) return null;
  return createPortal(
    <div className="boletin-ventana fixed inset-x-3 bottom-3 z-[65] sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[min(40rem,calc(100vw-3rem))]" role="dialog" aria-modal="false" aria-label={title}>
      <div className="ventana relative grid overflow-hidden shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)] sm:grid-cols-[13rem_1fr]">
        <div className="boletin-arte relative hidden items-center justify-center sm:flex" aria-hidden>
          <span className="boletin-aro" />
          <span className="boletin-sobre"><Icon name="mail" size={44} /></span>
        </div>
        <div className="p-5 sm:p-6">
          <button type="button" onClick={cerrar} aria-label={t("gallery.close")} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-navy">
            <Icon name="close" size={18} />
          </button>
          {eyebrow && <p className="text-xs font-bold uppercase tracking-wide text-[color:var(--color-action-deep)]">{eyebrow}</p>}
          <h2 className="mt-1 pr-8 font-display text-2xl font-extrabold uppercase leading-tight text-navy">{title}</h2>
          {texto && <p className="mt-2 text-sm leading-relaxed text-slate-600">{texto}</p>}
          <div className="mt-4"><SubscribeForm /></div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
