"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "@/components/brand/Icon";

/**
 * Vídeo del producto de la semana. Arranca silenciado (requisito del autoplay)
 * y se reintenta en el primer gesto del usuario si el navegador lo bloquea.
 * Con `prefers-reduced-motion` no se autorreproduce y se muestran los controles.
 */
export default function WeekVideo({
  src,
  poster,
  label,
}: {
  src: string;
  poster: string;
  label: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    setMounted(true);
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const reproducir = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    // Un solo vídeo en marcha: el hero rota fotos, no vídeo.
    document.querySelectorAll("video").forEach((otro) => {
      if (otro !== video && !otro.paused) otro.pause();
    });
    const intento = video.play();
    if (intento) intento.catch(() => {});
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (video) video.muted = muted;
  }, [muted]);

  useEffect(() => {
    if (!mounted) return;
    if (reduceMotion) {
      videoRef.current?.pause();
      return;
    }
    reproducir();
  }, [mounted, reduceMotion, pathname, reproducir]);

  // Algunos navegadores bloquean el autoplay hasta que hay un gesto del usuario.
  useEffect(() => {
    if (!mounted || reduceMotion) return;
    const limpiar = () => {
      document.removeEventListener("pointerdown", reintentar);
      document.removeEventListener("touchstart", reintentar);
    };
    const reintentar = () => {
      if (videoRef.current?.paused) reproducir();
      limpiar();
    };
    document.addEventListener("pointerdown", reintentar);
    document.addEventListener("touchstart", reintentar);
    return limpiar;
  }, [mounted, reduceMotion, reproducir]);

  useEffect(() => {
    const video = videoRef.current;
    return () => video?.pause();
  }, []);

  return (
    <>
      <video
        ref={videoRef}
        className="h-full w-full object-cover"
        src={src}
        poster={poster}
        autoPlay={mounted && !reduceMotion}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        controls={reduceMotion}
        aria-label={label}
      />
      {!reduceMotion && (
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-pressed={!muted}
          aria-label={muted ? "Activar sonido del vídeo" : "Silenciar el vídeo"}
          className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Icon name={muted ? "volumeOff" : "volume"} size={17} />
        </button>
      )}
    </>
  );
}
