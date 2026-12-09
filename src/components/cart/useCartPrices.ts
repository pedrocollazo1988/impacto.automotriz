"use client";
import { useEffect, useState } from "react";
import type { CartItem } from "@/components/CartProvider";

export type Line = { productId: number; variantId: number | null; slug: string | null; name: string | null; nameEn?: string | null; image: string | null; unitUsd: number; qty: number; stock: number; disponible: boolean; ok: boolean; totalUsd: number };
export type Precios = { lines: Line[]; subtotalUsd: number; allOk: boolean };

/**
 * Precios y existencias del carrito, pedidos al servidor. Lo usan la página
 * /carrito y el panel lateral. `activo` permite no pedir nada mientras el
 * panel está recogido.
 */
export function useCartPrices(items: CartItem[], activo = true) {
  const [data, setData] = useState<Precios | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!activo) return;
    if (!items.length) { setData(null); setLoading(false); return; }
    // Al cambiar cantidades se espera un instante: así cinco clics seguidos
    // no disparan cinco peticiones ni hacen parpadear el resumen.
    const ctrl = new AbortController();
    setLoading(true);
    // Sin corte, una conexión que no responde deja la vista en «actualizando»
    // para siempre y el visitante no puede ni ver ni quitar lo que guardó.
    const corte = window.setTimeout(() => { ctrl.abort(); setFailed(true); setLoading(false); }, 8000);
    const t = window.setTimeout(() => {
      fetch("/api/cart/price", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }), signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d?.lines)) { setData(d); setFailed(false); } else setFailed(true); })
        .catch(() => { if (!ctrl.signal.aborted) setFailed(true); })
        .finally(() => { window.clearTimeout(corte); if (!ctrl.signal.aborted) setLoading(false); });
    }, 180);
    return () => { window.clearTimeout(t); window.clearTimeout(corte); ctrl.abort(); };
  }, [items, activo]);
  return { data, loading, failed };
}

/** ¿Hay sesión iniciada? Para mandar al invitado a entrar antes de pagar. */
export function useSesion(activo = true) {
  const [session, setSession] = useState<"loading" | "in" | "out">("loading");
  useEffect(() => {
    if (!activo) return;
    fetch("/api/account/session")
      .then((r) => r.json())
      .then((m) => setSession(m ? "in" : "out"))
      .catch(() => setSession("out"));
  }, [activo]);
  return session;
}
