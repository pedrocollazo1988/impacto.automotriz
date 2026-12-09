"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { MAX_CANTIDAD, leerCarrito } from "@/lib/cart";
import { track } from "@/lib/analytics";

export type CartItem = { productId: number; variantId?: number | null; qty: number };
type Ctx = {
  items: CartItem[];
  count: number;
  add: (id: number, qty?: number, variantId?: number | null, max?: number) => void;
  setQty: (id: number, qty: number, variantId?: number | null, max?: number) => void;
  remove: (id: number, variantId?: number | null) => void;
  clear: () => void;
  ttlHoras: number;
  expiresAt: number | null;
  ready: boolean;
  aviso: string | null;
  /** Por qué el carrito guardado no está completo: caducó o tenía datos ilegibles. */
  problema: "caducado" | "ilegible" | null;
  /** Lo último que se añadió: el panel lo confirma en verde. */
  ultimo: { productId: number; variantId: number | null; qty: number; t: number } | null;
  /** Panel lateral del carrito (se abre desde la derecha). */
  panel: boolean;
  abrirPanel: () => void;
  cerrarPanel: () => void;
};
const C = createContext<Ctx | null>(null);
export const useCart = () => { const c = useContext(C); if (!c) throw new Error("CartProvider ausente"); return c; };
const same = (i: CartItem, id: number, v?: number | null) => i.productId === id && (i.variantId ?? null) === (v ?? null);

export function CartProvider({ children, ttlHoras = 24, aviso = null }: { children: ReactNode; ttlHoras?: number; aviso?: string | null }) {
  const horas = Math.max(1, Math.floor(ttlHoras) || 24);
  const ttlMs = horas * 60 * 60 * 1000;
  const [items, setItems] = useState<CartItem[]>([]);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [problema, setProblema] = useState<"caducado" | "ilegible" | null>(null);
  const hidratado = useRef(false);
  const [panel, setPanel] = useState(false);
  const [ultimo, setUltimo] = useState<Ctx["ultimo"]>(null);
  // Estables: el panel los usa como dependencia de sus efectos.
  const abrirPanel = useCallback(() => setPanel(true), []);
  const cerrarPanel = useCallback(() => { setPanel(false); setUltimo(null); }, []);

  useEffect(() => {
    let guardado: CartItem[] = [];
    let ts = Date.now();
    let problema: "caducado" | "ilegible" | null = null;
    try {
      const crudo = localStorage.getItem("cart");
      if (crudo) {
        let bruto: unknown = null;
        try { bruto = JSON.parse(crudo); } catch { problema = "ilegible"; }
        const leido = leerCarrito(bruto);
        guardado = leido.items;
        if (leido.descartadas > 0) problema = "ilegible";
      }
      const t = Number(localStorage.getItem("cart-saved-at"));
      if (Number.isFinite(t) && t > 0) ts = t;
    } catch {}
    if (guardado.length && Date.now() - ts >= ttlMs) {
      guardado = [];
      problema = "caducado";
      try { localStorage.removeItem("cart"); localStorage.removeItem("cart-saved-at"); } catch {}
    }
    // Lo ilegible se reescribe ya: si no, el aviso saldría en cada visita
    // porque el efecto de guardado no corre cuando la lista no cambia.
    if (problema === "ilegible") {
      try {
        if (guardado.length) { localStorage.setItem("cart", JSON.stringify(guardado)); localStorage.setItem("cart-saved-at", String(ts)); }
        else { localStorage.removeItem("cart"); localStorage.removeItem("cart-saved-at"); }
      } catch {}
    }
    setItems(guardado);
    setSavedAt(guardado.length ? ts : null);
    setProblema(problema);
    setReady(true);
    // El TTL solo se lee al montar: cambiarlo desde el panel se aplica al recargar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    // La primera pasada es la hidratación: no debe reiniciar el contador.
    if (!hidratado.current) { hidratado.current = true; return; }
    const ahora = Date.now();
    setSavedAt(items.length ? ahora : null);
    try {
      localStorage.setItem("cart", JSON.stringify(items));
      if (items.length) localStorage.setItem("cart-saved-at", String(ahora));
      else { localStorage.removeItem("cart-saved-at"); }
    } catch {}
    // Ya se reescribió con datos legibles: el aviso solo hace falta una vez.
    setProblema(null);
  }, [items, ready]);

  useEffect(() => {
    if (!ready || !savedAt) return;
    const revisar = () => {
      if (Date.now() - savedAt < ttlMs) return;
      setItems([]);
      setSavedAt(null);
      try { localStorage.removeItem("cart"); localStorage.removeItem("cart-saved-at"); } catch {}
    };
    const t = window.setInterval(revisar, 60_000);
    revisar();
    return () => window.clearInterval(t);
  }, [ready, savedAt, ttlMs]);

  const add = (id: number, qty = 1, v: number | null = null, max = MAX_CANTIDAD) => {
    const tope = Math.max(0, Math.min(MAX_CANTIDAD, Math.floor(max)));
    if (tope <= 0) return;
    track("add_to_cart", { item_id: v ?? id, quantity: qty });
    setUltimo({ productId: id, variantId: v ?? null, qty: Math.max(1, Math.floor(qty)), t: Date.now() });
    const suma = Math.max(1, Math.floor(qty));
    setItems((p) => p.some((i) => same(i, id, v))
      ? p.map((i) => same(i, id, v) ? { ...i, qty: Math.min(tope, i.qty + suma) } : i)
      : [...p, { productId: id, variantId: v, qty: Math.min(tope, suma) }]);
  };
  const setQty = (id: number, qty: number, v?: number | null, max = MAX_CANTIDAD) => setItems((p) => p.map((i) => {
    if (!same(i, id, v)) return i;
    const tope = Math.max(1, Math.min(MAX_CANTIDAD, Math.floor(max)));
    return { ...i, qty: Math.max(1, Math.min(tope, Math.floor(qty))) };
  }));
  const remove = (id: number, v?: number | null) => setItems((p) => p.filter((i) => !same(i, id, v)));
  return <C.Provider value={{ items, count: items.reduce((s, i) => s + i.qty, 0), add, setQty, remove, clear: () => setItems([]), ttlHoras: horas, expiresAt: savedAt ? savedAt + ttlMs : null, ready, aviso, problema, ultimo, panel, abrirPanel, cerrarPanel }}>{children}</C.Provider>;
}
