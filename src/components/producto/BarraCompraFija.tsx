"use client";
import { usd } from "@/lib/dinero";
import { useEffect, useState } from "react";
import Icon from "@/components/brand/Icon";
import { useCart } from "@/components/CartProvider";
import { usePreferences } from "@/components/site/Preferences";

/**
 * Barra de compra fija al pie: aparece cuando el bloque de «Añadir al carrito»
 * de la ficha queda fuera de la pantalla. Sin variantes añade directamente;
 * con variantes sube al selector para que el cliente elija.
 */
export default function BarraCompraFija({ productId, nombre, foto, precio, stock, conVariantes, objetivo }: {
  productId: number; nombre: string; foto: string | null; precio: number; stock: number; conVariantes: boolean; objetivo: string;
}) {
  const { t } = usePreferences();
  const { items, add, abrirPanel } = useCart();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = document.getElementById(objetivo);
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [objetivo]);

  const enCarrito = items.filter((i) => i.productId === productId).reduce((s, i) => s + i.qty, 0);
  const agotado = stock <= 0 || (!conVariantes && enCarrito >= stock);
  const accion = () => {
    if (conVariantes || agotado) {
      document.getElementById(objetivo)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    add(productId, 1, null, stock);
    abrirPanel();
  };

  return (
    <div className={`barra-compra print:hidden ${visible ? "barra-compra-on" : ""}`} aria-hidden={!visible}>
      <div className="container-x flex items-center gap-3 py-2.5">
        {foto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" className="hidden h-11 w-11 shrink-0 rounded-lg bg-white object-contain sm:block" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-navy">{nombre}</p>
          <p className="font-display text-base font-extrabold text-navy">{usd(precio)} <span className="text-[11px] font-bold text-slate-500">USD</span></p>
        </div>
        <button type="button" onClick={accion} tabIndex={visible ? 0 : -1} className="btn btn-emphasis shrink-0 !px-4">
          <Icon name="cart" size={17} />
          {stock <= 0 ? t("sticky.notify") : conVariantes ? t("sticky.choose") : t("sticky.add")}
        </button>
      </div>
    </div>
  );
}
