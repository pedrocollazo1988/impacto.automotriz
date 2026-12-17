type Params = Record<string, string | number | boolean | undefined>;

/** Envía un evento a GA4 si la persona aceptó las cookies y hay ID configurado. */
export function track(evento: string, params: Params = {}) {
  if (typeof window === "undefined") return;
  // Mismo dato que guarda el aviso de cookies (src/lib/consentimiento.ts).
  try {
    const c = JSON.parse(localStorage.getItem("ia_cookies") || "null") as { analitica?: boolean } | null;
    if (!c?.analitica) return;
  } catch { return; }
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag === "function") gtag("event", evento, params);
}
