"use client";
import AuthForm from "@/components/AuthForm";
import Ventana from "@/components/site/Ventana";
import { usePreferences } from "@/components/site/Preferences";

/**
 * Iniciar sesión / crear cuenta en una ventana centrada sobre la página en la
 * que está el cliente (pedido de Pedro, dic 2026). `next` es a dónde ir tras
 * entrar (el checkout, normalmente) y `aviso` un mensaje en verde arriba.
 */
export default function AuthModal({ open, onClose, next, aviso }: { open: boolean; onClose: () => void; next?: string; aviso?: string }) {
  const { t } = usePreferences();
  return (
    <Ventana open={open} onClose={onClose} label={t("menu.entrar")}>
      <AuthForm next={next} aviso={aviso} />
    </Ventana>
  );
}
