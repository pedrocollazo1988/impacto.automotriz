export const MIN_CLAVE = 10;

/** Misma regla en cliente y servidor: 10 caracteres como mínimo, con letra y número. */
export function esContrasenaValida(pw: string) {
  return pw.length >= MIN_CLAVE && /[A-Za-z]/.test(pw) && /\d/.test(pw);
}

export type FuerzaPassword = "vacia" | "debil" | "media" | "fuerte";

const COMUNES = new Set([
  "1234567890", "123456789", "12345678", "password", "password1", "contrasena", "contraseña",
  "qwertyuiop", "qwerty123", "iloveyou", "admin1234", "administrador", "bienvenido", "impacto123",
]);

const SECUENCIAS = /(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|wert|asdf|sdfg|zxcv)/i;

/**
 * Fuerza con el criterio de NIST SP 800-63B y OWASP: manda la longitud, la
 * variedad suma, y lo común o repetitivo se queda en débil por muy largo que
 * sea. No se exige composición obligatoria: solo se informa al cliente.
 */
export function medirFuerza(pw: string): { nivel: FuerzaPassword; puntos: number } {
  const p = pw ?? "";
  if (!p) return { nivel: "vacia", puntos: 0 };
  let puntos = 0;
  if (p.length >= MIN_CLAVE) puntos += 1;
  if (p.length >= 14) puntos += 1;
  const tipos = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  if (tipos >= 2) puntos += 1;
  if (tipos >= 3) puntos += 1;
  const baja = p.toLowerCase();
  const floja = COMUNES.has(baja) || SECUENCIAS.test(baja) || /^(.)\1+$/.test(p) || /^\d+$/.test(p);
  if (floja) puntos = Math.min(puntos, 1);
  const nivel: FuerzaPassword = puntos <= 1 ? "debil" : puntos <= 3 ? "media" : "fuerte";
  return { nivel, puntos };
}
