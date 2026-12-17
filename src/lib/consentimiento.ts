"use client";
import { useEffect, useState } from "react";

/**
 * Consentimiento de cookies (solo en el navegador).
 *
 * Las cookies y el almacenamiento técnicos (sesión, idioma, carrito, tema y la
 * verificación antibots de Cloudflare) no necesitan permiso. Lo demás va por
 * categorías y no se carga hasta que la persona lo acepta:
 * - analitica: Google Analytics 4 (solo si NEXT_PUBLIC_GA_ID está definido).
 * - mapas: mapas de Google incrustados (Google pone sus propias cookies).
 *
 * La decisión se guarda 12 meses en localStorage; pasado ese plazo, o si
 * cambian las categorías (VERSION), se vuelve a preguntar.
 */
export const CLAVE_CONSENTIMIENTO = "ia_cookies";
const CLAVE_ANTIGUA = "cookie-consent"; // la del aviso viejo de analítica: "yes" | "no"
const VERSION = 1;
const VIGENCIA_MS = 365 * 86_400_000;
const EVENTO = "ia-consentimiento";
const EVENTO_ABRIR = "ia-cookies-abrir";

export type Preferencias = { analitica: boolean; mapas: boolean };
export type Consentimiento = Preferencias & { v: number; fecha: number };

export const TODO: Preferencias = { analitica: true, mapas: true };
export const NADA: Preferencias = { analitica: false, mapas: false };

export function leerConsentimiento(): Consentimiento | null {
  try {
    const bruto = localStorage.getItem(CLAVE_CONSENTIMIENTO);
    if (bruto) {
      const c = JSON.parse(bruto) as Partial<Consentimiento>;
      if (c && c.v === VERSION && typeof c.fecha === "number" && Date.now() - c.fecha < VIGENCIA_MS) {
        return { v: VERSION, fecha: c.fecha, analitica: c.analitica === true, mapas: c.mapas === true };
      }
      return null;
    }
    // Quien ya respondió al aviso antiguo no vuelve a ver la pregunta de analítica.
    const antigua = localStorage.getItem(CLAVE_ANTIGUA);
    if (antigua === "yes" || antigua === "no") {
      return guardarConsentimiento({ analitica: antigua === "yes", mapas: false }, false);
    }
  } catch {}
  return null;
}

export function guardarConsentimiento(p: Preferencias, avisar = true): Consentimiento {
  const c: Consentimiento = { v: VERSION, fecha: Date.now(), analitica: !!p.analitica, mapas: !!p.mapas };
  try {
    localStorage.setItem(CLAVE_CONSENTIMIENTO, JSON.stringify(c));
    localStorage.removeItem(CLAVE_ANTIGUA);
  } catch {}
  if (avisar) window.dispatchEvent(new CustomEvent(EVENTO, { detail: c }));
  return c;
}

/** Abre de nuevo el aviso para cambiar la decisión (enlace «Cookies» del pie). */
export function abrirAjustesCookies() {
  window.dispatchEvent(new Event(EVENTO_ABRIR));
}

export function alAbrirAjustes(fn: () => void) {
  window.addEventListener(EVENTO_ABRIR, fn);
  return () => window.removeEventListener(EVENTO_ABRIR, fn);
}

/**
 * Decisión actual. `listo` es false hasta leer localStorage (en el servidor y
 * en el primer render no se sabe), para no cargar nada antes de tiempo.
 */
export function useConsentimiento() {
  const [estado, setEstado] = useState<{ listo: boolean; c: Consentimiento | null }>({ listo: false, c: null });
  useEffect(() => {
    setEstado({ listo: true, c: leerConsentimiento() });
    const cambio = (e: Event) => setEstado({ listo: true, c: (e as CustomEvent<Consentimiento>).detail ?? leerConsentimiento() });
    const otraPestana = (e: StorageEvent) => { if (e.key === CLAVE_CONSENTIMIENTO) setEstado({ listo: true, c: leerConsentimiento() }); };
    window.addEventListener(EVENTO, cambio);
    window.addEventListener("storage", otraPestana);
    return () => { window.removeEventListener(EVENTO, cambio); window.removeEventListener("storage", otraPestana); };
  }, []);
  return estado;
}
