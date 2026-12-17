"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";
import ZonaForm from "./ZonaForm";
import type { AlcanceZona } from "@/lib/tiendas";

/** Lo que el navegador necesita saber de cada tienda para el selector. */
export type TiendaLigera = { id: number; slug: string; name: string; provinceId: number; provinceName: string; municipalityId: number; municipalityName: string; isMain: boolean };
export type ZonaCliente = {
  municipalityId: number; municipalityName: string; provinceId: number; provinceName: string;
  alcance: AlcanceZona; tiendas: { id: number; slug: string; name: string }[];
} | null;

type Lugar = { municipalityId: number; municipalityName: string; provinceId: number; provinceName: string };
type Ctx = { zona: ZonaCliente; tiendas: TiendaLigera[]; abierto: boolean; abrir: () => void; fijar: (l: Lugar | null) => void };
const ZonaContext = createContext<Ctx>({ zona: null, tiendas: [], abierto: false, abrir: () => {}, fijar: () => {} });
export const useZona = () => useContext(ZonaContext);

// Zona del visitante (provincia y municipio) para toda la tienda: la cabecera
// la enseña, la portada la sugiere y el checkout la usa de partida. El diálogo
// vive aquí una sola vez.
export default function ZonaProvider({ zona, tiendas, children }: { zona: ZonaCliente; tiendas: TiendaLigera[]; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  // Mientras el servidor vuelve a pintar la página con la zona nueva (puede
  // tardar unos segundos), la cabecera ya enseña la elegida.
  const [optimista, setOptimista] = useState<ZonaCliente | undefined>(undefined);
  useEffect(() => setOptimista(undefined), [zona]);
  const abrir = useCallback(() => setAbierto(true), []);
  const fijar = useCallback((l: Lugar | null) => {
    if (!l) { setOptimista(null); return; }
    const enMun = tiendas.filter((x) => x.municipalityId === l.municipalityId);
    const enProv = tiendas.filter((x) => x.provinceId === l.provinceId);
    const lista = enMun.length ? enMun : enProv;
    setOptimista({ ...l, alcance: enMun.length ? "municipio" : enProv.length ? "provincia" : "ninguna", tiendas: lista.map(({ id, slug, name }) => ({ id, slug, name })) });
  }, [tiendas]);
  const actual = optimista === undefined ? zona : optimista;
  const valor = useMemo(() => ({ zona: actual, tiendas, abierto, abrir, fijar }), [actual, tiendas, abierto, abrir, fijar]);
  return (
    <ZonaContext.Provider value={valor}>
      {children}
      {abierto && <ZonaDialog onClose={() => setAbierto(false)} />}
    </ZonaContext.Provider>
  );
}

function ZonaDialog({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences();
  const caja = useRef<HTMLDivElement>(null);
  const volverA = useRef<Element | null>(null);

  useEffect(() => {
    volverA.current = document.activeElement;
    const cerrarConEsc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", cerrarConEsc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    caja.current?.querySelector<HTMLElement>("select, button")?.focus();
    return () => {
      document.removeEventListener("keydown", cerrarConEsc);
      document.body.style.overflow = overflow;
      (volverA.current as HTMLElement | null)?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="zona-modal" role="dialog" aria-modal="true" aria-labelledby="zona-titulo">
      <div className="zona-velo" onClick={onClose} aria-hidden />
      <div ref={caja} className="zona-caja">
        <div className="zona-cabeza">
          <span className="zona-icono" aria-hidden><Icon name="pin" size={20} /></span>
          <div className="min-w-0">
            <h2 id="zona-titulo" className="font-display text-lg font-extrabold leading-tight text-white">{t("zona.title")}</h2>
            <p className="mt-0.5 text-sm text-white/75">{t("zona.subtitle")}</p>
          </div>
          <button type="button" onClick={onClose} className="zona-cerrar" aria-label={t("zona.close")}><Icon name="close" size={18} /></button>
        </div>
        <div className="p-5">
          <ZonaForm onDone={onClose} />
        </div>
      </div>
    </div>
  );
}
