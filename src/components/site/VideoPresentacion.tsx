"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/brand/Icon";

/**
 * Vídeo de presentación que no pesa en la carga de la página: ni el póster ni
 * el vídeo se piden hasta que el bloque se acerca a la pantalla. Entonces se
 * reproduce en bucle y en silencio (no tiene sonido) y se pausa al salir.
 * Con `prefers-reduced-motion` no arranca solo: muestra los controles.
 */
export default function VideoPresentacion({ src, poster, label, playLabel }: {
  src: string; poster: string; label: string; playLabel: string;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [cerca, setCerca] = useState(false);
  const [quieto, setQuieto] = useState(false);

  useEffect(() => {
    setQuieto(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = caja.current;
    if (!el || !("IntersectionObserver" in window)) { setCerca(true); return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setCerca(true);
      const v = video.current;
      if (!v) return;
      if (e.isIntersecting && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) void v.play().catch(() => {});
      else if (!e.isIntersecting) v.pause();
    }, { rootMargin: "300px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={caja} className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[color:var(--color-navy-deep)]">
      {cerca ? (
        <video
          ref={video}
          className="absolute inset-0 h-full w-full object-cover"
          src={src}
          poster={poster}
          muted
          loop
          playsInline
          autoPlay={!quieto}
          preload={quieto ? "none" : "auto"}
          controls={quieto}
          aria-label={label}
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-white/70">
          <Icon name="play" size={36} />
          <span className="sr-only">{playLabel}</span>
        </span>
      )}
    </div>
  );
}
