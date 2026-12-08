"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const INTERVALO = 5500;

/**
 * Fondo del banner: fotos de los productos destacados que se funden una en
 * otra detrás del texto, en monocromo azulado (mix-blend luminosity sobre el
 * azul marino) para que no compitan con el titular ni con el buscador.
 * Es decorativo: sin texto alternativo, fuera del árbol accesible. Con
 * "reducir movimiento" se queda en la primera foto y sin zoom.
 */
export default function HeroBackdrop({ images }: { images: string[] }) {
  const [i, setI] = useState(0);
  const [mover, setMover] = useState(false);
  const n = images.length;

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => setMover(!mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  useEffect(() => {
    if (!mover || n < 2) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setI((v) => (v + 1) % n);
    }, INTERVALO);
    return () => window.clearInterval(id);
  }, [mover, n]);

  if (n === 0) return null;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {images.map((src, k) => (
        <div
          key={src}
          className={`hero-backdrop-slide absolute inset-0 transition-opacity duration-[1600ms] ease-in-out ${k === i ? "opacity-100" : "opacity-0"}`}
          data-activo={k === i && mover ? "true" : undefined}
        >
          <Image
            src={src}
            alt=""
            fill
            sizes="100vw"
            quality={60}
            priority={k === 0}
            fetchPriority={k === 0 ? "high" : "low"}
            className="object-cover opacity-70 mix-blend-luminosity"
            unoptimized={src.endsWith(".svg")}
          />
        </div>
      ))}
      {/* Velo: denso a la izquierda (titular) y más abierto a la derecha. */}
      <div className="absolute inset-0 bg-gradient-to-r from-[color:var(--color-navy-deep)]/95 via-[color:var(--color-navy-deep)]/70 to-[color:var(--color-navy-deep)]/25" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[color:var(--color-navy-deep)] to-transparent" />
    </div>
  );
}
