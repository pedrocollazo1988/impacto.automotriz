"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "@/components/brand/Icon";

/**
 * Vídeo de la selección de la semana. Arranca con sonido; si el navegador lo
 * bloquea (solo permite autoplay silenciado sin gesto previo) se cae a silencio
 * y el primer clic o toque en la página vuelve a intentarlo con audio.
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
  const [muted, setMuted] = useState(false);
  const [bloqueado, setBloqueado] = useState(false);

  useEffect(() => {
    setMounted(true);
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const reproducir = useCallback(async (conSonido: boolean) => {
    const video = videoRef.current;
    if (!video) return;
    // Un solo vídeo en marcha: el hero rota fotos, no vídeo.
    document.querySelectorAll("video").forEach((otro) => {
      if (otro !== video && !otro.paused) otro.pause();
    });
    video.muted = !conSonido;
    try {
      await video.play();
      setMuted(!conSonido);
      setBloqueado(false);
    } catch {
      if (!conSonido) return;
      video.muted = true;
      setMuted(true);
      setBloqueado(true);
      try {
        await video.play();
      } catch {
        /* si tampoco deja, el reintento por gesto lo resuelve */
      }
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (reduceMotion) {
      videoRef.current?.pause();
      return;
    }
    void reproducir(true);
  }, [mounted, reduceMotion, pathname, reproducir]);

  useEffect(() => {
    if (!mounted || reduceMotion || !bloqueado) return;
    const reintentar = () => void reproducir(true);
    document.addEventListener("pointerdown", reintentar, { once: true });
    document.addEventListener("keydown", reintentar, { once: true });
    document.addEventListener("touchstart", reintentar, { once: true });
    return () => {
      document.removeEventListener("pointerdown", reintentar);
      document.removeEventListener("keydown", reintentar);
      document.removeEventListener("touchstart", reintentar);
    };
  }, [mounted, reduceMotion, bloqueado, reproducir]);

  useEffect(() => {
    const video = videoRef.current;
    return () => video?.pause();
  }, []);

  const alternarSonido = () => {
    const video = videoRef.current;
    if (!video) return;
    const siguiente = !muted;
    video.muted = siguiente;
    setMuted(siguiente);
    if (!siguiente) {
      setBloqueado(false);
      void video.play().catch(() => {});
    }
  };

  return (
    <>
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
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
          onClick={alternarSonido}
          aria-pressed={!muted}
          aria-label={muted ? "Activar el sonido del vídeo" : "Silenciar el vídeo"}
          className={`absolute bottom-3 right-3 z-10 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-2 text-xs font-medium text-white backdrop-blur transition hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            bloqueado && muted ? "ring-2 ring-white/80" : ""
          }`}
        >
          <Icon name={muted ? "volumeOff" : "volume"} size={17} />
          {bloqueado && muted && <span>Activar sonido</span>}
        </button>
      )}
    </>
  );
}
