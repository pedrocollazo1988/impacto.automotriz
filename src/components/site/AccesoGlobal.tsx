"use client";
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import AuthModal from "@/components/site/AuthModal";
import ResetModal from "@/components/site/ResetModal";
import { usePreferences } from "@/components/site/Preferences";
import { EVENTO_ACCESO, abrirAcceso, rutaSegura, type OpcionesAcceso } from "@/lib/acceso";

/**
 * Una sola ventana de acceso para toda la tienda. Se abre con abrirAcceso() o
 * desde la dirección: ?entrar=/ruta (p. ej. /carrito?entrar=/checkout),
 * ?restablecer=TOKEN (enlace del correo) y &aviso=clave (contraseña cambiada).
 */
export default function AccesoGlobal() {
  const { t } = usePreferences();
  const path = usePathname();
  const [acceso, setAcceso] = useState<OpcionesAcceso | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const cerrar = useCallback(() => setAcceso(null), []);
  const cerrarReset = useCallback(() => setToken(null), []);

  useEffect(() => {
    const abrir = (e: Event) => { setToken(null); setAcceso((e as CustomEvent<OpcionesAcceso>).detail ?? {}); };
    window.addEventListener(EVENTO_ACCESO, abrir);
    return () => window.removeEventListener(EVENTO_ACCESO, abrir);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const entrar = url.searchParams.get("entrar");
    const restablecer = url.searchParams.get("restablecer");
    const aviso = url.searchParams.get("aviso") === "clave" ? "clave" as const : undefined;
    if (entrar === null && restablecer === null) return;
    if (restablecer) setToken(restablecer);
    else setAcceso({ next: rutaSegura(entrar), aviso });
    // Se limpia la dirección: recargar no debe volver a abrir la ventana. Se
    // espera un instante porque el router de Next, al montar, reescribe la
    // dirección con la original y deshacía la limpieza.
    ["entrar", "restablecer", "aviso"].forEach((k) => url.searchParams.delete(k));
    const id = window.setTimeout(() => window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash), 150);
    return () => window.clearTimeout(id);
  }, [path]);

  return (
    <>
      <AuthModal open={!!acceso} onClose={cerrar} next={acceso?.next} aviso={acceso?.aviso === "clave" ? t("auth.passwordChangedLogin") : undefined} />
      <ResetModal token={token} onClose={cerrarReset} onHecho={() => { setToken(null); abrirAcceso({ aviso: "clave" }); }} />
    </>
  );
}
