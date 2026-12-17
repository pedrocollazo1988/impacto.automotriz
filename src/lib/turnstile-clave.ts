/**
 * Claves de Cloudflare Turnstile con formato comprobado.
 *
 * Turnstile solo se activa si la clave tiene la forma real («0x» + letras y
 * números). Un valor mal guardado en el hosting (por ejemplo «0») lo deja
 * apagado en lugar de bloquear todos los formularios de la tienda.
 */
export function claveTurnstileValida(v: string | undefined | null): v is string {
  return !!v && /^0x[0-9A-Za-z_-]{16,}$/.test(v.trim());
}

const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Site key pública si es válida; cadena vacía si Turnstile está apagado. */
export const TURNSTILE_SITE_KEY = claveTurnstileValida(siteKey) ? siteKey.trim() : "";
