"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/brand/Icon";
import Logo from "@/components/brand/Logo";
import { usePreferences } from "@/components/site/Preferences";

/**
 * Ventana centrada sobre la página (acceso, contraseña). Va en un portal al
 * <body>: la cabecera usa transform y dejaría el "fixed" encerrado en ella.
 */
export default function Ventana({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const { t } = usePreferences();
  const caja = useRef<HTMLDivElement>(null);
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);

  useEffect(() => {
    if (!open) return;
    const previo = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", esc);
    // Foco en el primer campo del formulario.
    const id = window.setTimeout(() => caja.current?.querySelector<HTMLElement>("input:not([type=hidden]):not([tabindex='-1']), button")?.focus(), 30);
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", esc);
      previo?.focus?.();
    };
  }, [open, onClose]);

  if (!open || !montado) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true" aria-label={label}>
      <div className="fixed inset-0 bg-[rgb(6_24_51_/_0.6)] backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div className="relative flex min-h-full items-center justify-center p-4">
        <div ref={caja} className="ventana relative w-full max-w-md shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)]">
          {/* Cabecera de marca: la misma banda azul marino con raya naranja que
              el panel del carrito, para que todas las ventanas sean de la casa. */}
          <div className="panel-cabecera flex items-center justify-between gap-3 rounded-t-2xl px-5 py-3.5">
            <Logo variant="light" size="sm" href={null} />
            <button type="button" onClick={onClose} aria-label={t("gallery.close")} className="panel-cerrar">
              <Icon name="close" size={18} />
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
