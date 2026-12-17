"use client";
import { useEffect, useRef } from "react";

/**
 * Titular que entra letra a letra al aparecer en pantalla (efecto de las
 * tiendas de referencia en su bloque de cierre). Sin JS o con «reducir
 * movimiento» se ve entero desde el principio.
 */
export default function TituloLetras({ texto, className = "" }: { texto: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.letras = "";
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      el.dataset.letras = "on";
      io.disconnect();
    }, { rootMargin: "0px 0px -15% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  let n = 0;
  return (
    <h2 ref={ref} className={`titulo-letras ${className}`} aria-label={texto}>
      {texto.split(/(\s+)/).map((palabra, i) =>
        /^\s+$/.test(palabra) ? " " : (
          <span key={i} aria-hidden className="inline-block whitespace-nowrap">
            {[...palabra].map((c, j) => <span key={j} className="letra" style={{ ["--i" as string]: n++ }}>{c}</span>)}
          </span>
        ),
      )}
    </h2>
  );
}
