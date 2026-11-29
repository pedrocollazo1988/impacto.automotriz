"use client";
import { useEffect } from "react";

// El contador de visitas se avisa desde el navegador: escribir en la base
// durante el render retrasaba la ficha por una cifra que no se ve en ella.
export default function ProductViews({ id }: { id: number }) {
  useEffect(() => {
    const clave = `visto:${id}`;
    try {
      if (sessionStorage.getItem(clave)) return;
      sessionStorage.setItem(clave, "1");
    } catch {}
    const enviar = () => {
      fetch("/api/products/view", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
        keepalive: true,
      }).catch(() => {});
    };
    const rico = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (rico.requestIdleCallback) rico.requestIdleCallback(enviar);
    else window.setTimeout(enviar, 1500);
  }, [id]);
  return null;
}
