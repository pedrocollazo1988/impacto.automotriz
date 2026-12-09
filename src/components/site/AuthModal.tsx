"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/brand/Icon";
import AuthForm from "@/components/AuthForm";
import { usePreferences } from "@/components/site/Preferences";

/**
 * Iniciar sesión / crear cuenta en una ventana centrada sobre la página en la
 * que está el cliente (pedido de Pedro, dic 2026). Va en un portal al <body>:
 * la cabecera usa transform y dejaría el "fixed" encerrado dentro de ella.
 * /cuenta sigue existiendo para los enlaces con ?next= y los correos.
 */
export default function AuthModal({ open, onClose }: { open: boolean; onClose: () => void }) {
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
    <div className="fixed inset-0 z-[70] overflow-y-auto" role="dialog" aria-modal="true" aria-label={t("menu.entrar")}>
      <div className="fixed inset-0 bg-[rgb(6_24_51_/_0.6)] backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div className="relative flex min-h-full items-center justify-center p-4">
        <div ref={caja} className="relative w-full max-w-md shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)]">
          <button
            type="button"
            onClick={onClose}
            aria-label={t("gallery.close")}
            className="absolute -right-3 -top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-white text-slate-600 shadow-md ring-1 ring-slate-200 transition hover:bg-slate-100 hover:text-navy dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600"
          >
            <Icon name="close" size={18} />
          </button>
          <AuthForm />
        </div>
      </div>
    </div>,
    document.body,
  );
}
