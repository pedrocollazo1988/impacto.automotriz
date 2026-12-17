"use client";
import { usd } from "@/lib/dinero";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";

export type HeroGiroDatos = {
  slug: string;
  nombre: string;
  precio: number;
  /** Modelo .glb/.gltf subido en el panel (pestaña «Visor 3D»). */
  modelo?: string | null;
  /** Vídeo real del vehículo girando (giro 360 o vídeo del visor 3D). */
  video?: string | null;
  /** Versión WebM del mismo vídeo (más ligera); el navegador elige la que sepa leer. */
  videoWebm?: string | null;
  /** Fotograma del vídeo: se ve al instante y es lo único que ve quien pide menos movimiento. */
  poster?: string | null;
  /** Foto real del producto: se ve al instante mientras llega el 3D. */
  foto?: string | null;
};

// Conexiones donde no merece la pena descargar varios MB sin que el cliente lo pida.
function conexionLenta() {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || /(^|-)2g$/.test(c.effectiveType ?? ""));
}

// Espera a que la portada termine de cargar y el navegador esté libre: el 3D
// nunca compite con el titular, las fotos ni el buscador.
function cuandoLibre(fn: () => void) {
  let cancelado = false;
  let idle: number | undefined;
  const lanzar = () => {
    if (cancelado) return;
    idle = typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(() => !cancelado && fn(), { timeout: 2500 })
      : window.setTimeout(() => !cancelado && fn(), 600);
  };
  if (document.readyState === "complete") lanzar();
  else window.addEventListener("load", lanzar, { once: true });
  return () => {
    cancelado = true;
    window.removeEventListener("load", lanzar);
    if (idle === undefined) return;
    if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
    window.clearTimeout(idle);
  };
}

/**
 * Escaparate del banner: el triciclo girando 360° nada más entrar.
 * Solo usa material real subido en el panel (un GLB o un vídeo grabado), nunca
 * un giro inventado. Primero se ve la foto real; el visor de Google (~300 KB)
 * o el vídeo se cargan cuando la página ya está lista. Con ahorro de datos o
 * 2G se queda en la foto con un botón para cargarlo.
 */
export default function HeroGiro({ datos }: { datos: HeroGiroDatos }) {
  const { t } = usePreferences();
  const [cargar, setCargar] = useState(false);
  const [listo, setListo] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [lenta, setLenta] = useState(false);
  const [quieto, setQuieto] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const usaModelo = !!datos.modelo;

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    setQuieto(mq.matches);
    if (conexionLenta()) { setLenta(true); return; }
    return cuandoLibre(() => setCargar(true));
  }, []);

  useEffect(() => {
    if (!cargar || !usaModelo) return;
    let vivo = true;
    import("@google/model-viewer").then(() => vivo && setListo(true)).catch(() => vivo && setFallo(true));
    return () => { vivo = false; };
  }, [cargar, usaModelo]);

  // El vídeo se pausa fuera de pantalla: no gasta batería ni CPU mientras se
  // lee el resto de la portada.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || quieto) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) void v.play().catch(() => {}); else v.pause(); }, { threshold: 0.2 });
    io.observe(v);
    return () => io.disconnect();
  }, [cargar, quieto]);

  const verModelo = cargar && usaModelo && listo && !fallo;
  const verVideo = cargar && !usaModelo && !!datos.video;
  const titulo = t("home.spinAlt").replace("{name}", datos.nombre);

  return (
    <figure className="relative m-0 overflow-hidden rounded-2xl bg-[color:var(--color-canvas)] text-navy shadow-xl">
      <div className={`escenario relative w-full ${datos.poster ? "aspect-video bg-[#071226]" : "aspect-[16/11]"}`}>
        {(datos.poster || datos.foto) && !verVideo && (
          <Image src={(datos.poster || datos.foto)!} alt={titulo} fill priority sizes="(max-width:1024px) 100vw, 45vw"
            className={`${datos.poster ? "object-cover" : "object-contain"} transition-opacity duration-500 ${verModelo ? "opacity-0" : "opacity-100"}`}
            unoptimized={(datos.poster || datos.foto)!.endsWith(".svg")} />
        )}
        {verModelo && (
          <model-viewer
            src={datos.modelo!}
            alt={titulo}
            camera-controls
            auto-rotate={quieto ? undefined : true}
            auto-rotate-delay="0"
            rotation-per-second="24deg"
            interaction-prompt="none"
            touch-action="pan-y"
            disable-zoom
            shadow-intensity="1"
            exposure="1"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", backgroundColor: "transparent" }}
          />
        )}
        {verVideo && (
          <video ref={videoRef} poster={datos.poster ?? datos.foto ?? undefined} aria-label={titulo}
            className={`absolute inset-0 h-full w-full ${datos.poster ? "object-cover" : "object-contain"}`}
            muted loop playsInline autoPlay={!quieto} preload="auto" controls={quieto}>
            {datos.videoWebm && <source src={datos.videoWebm} type="video/webm" />}
            <source src={datos.video!} type="video/mp4" />
          </video>
        )}
        {lenta && !cargar && (
          <button type="button" onClick={() => setCargar(true)}
            className="btn btn-sm absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-[color:var(--color-navy)] text-white">
            <Icon name="refresh" size={14} /> {t("home.spinLoad")}
          </button>
        )}
        <span className="pointer-events-none absolute right-3 top-3 flex items-center gap-1.5 rounded-md bg-[color:var(--color-emphasis)] px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-[color:var(--color-navy-deep)] shadow">
          <Icon name="star" size={12} /> {t("home.spinLeader")}
        </span>
      </div>
      <figcaption className="flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <p className="line-clamp-2 font-display text-sm font-extrabold uppercase leading-tight">{datos.nombre}</p>
          <p className="text-sm font-bold text-[color:var(--color-emphasis-ink)]">{usd(datos.precio)} USD</p>
        </div>
        <Link href={`/producto/${datos.slug}`} className="btn btn-emphasis btn-sm shrink-0">
          {t("home.weekCta")} <Icon name="chevronRight" size={14} />
        </Link>
      </figcaption>
    </figure>
  );
}
