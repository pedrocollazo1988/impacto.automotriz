// Política de contraseñas de los clientes, la misma en el navegador y en el
// servidor. Sigue NIST SP 800-63B (rev. 4, 2025) y OWASP ASVS 5.0 (V6.2):
//
//  · Manda la longitud: de 12 a 64 caracteres. ASVS pide 8 como mínimo y
//    recomienda 15; NIST pide 15 cuando la contraseña es el único factor.
//    12 es el punto medio que no espanta al cliente de mostrador y casi
//    duplica la resistencia de las 10 que había.
//  · Sin reglas de composición: no se obliga a mezclar mayúsculas, números ni
//    símbolos (ambas normas lo desaconsejan porque lleva a "Clave2026!").
//  · Se rechazan las contraseñas comunes o previsibles (lista de bloqueo,
//    series de teclado, repeticiones) y las que contienen el nombre o el
//    correo de la cuenta.
//  · Se admite todo: espacios, tildes, eñes, emojis. No se recorta nada.
//  · No caducan: solo se cambian si el cliente quiere o si hay sospecha.

export const MIN_CLAVE = 12;
export const MAX_CLAVE = 64;

/** Contraseñas muy usadas (en filtraciones y en español) que llegan a 12
 *  caracteres. Las cortas ya las frena la longitud. */
const COMUNES = new Set([
  "123456789012", "1234567890123", "12345678901234", "111111111111", "000000000000", "123123123123",
  "qwertyuiopas", "qwertyuiop12", "qwerty123456", "1q2w3e4r5t6y", "1qaz2wsx3edc", "zaq12wsxcde3",
  "passwordpassword", "password1234", "password123456", "contraseña123", "contrasena123", "contraseña1234",
  "contrasena1234", "micontraseña", "micontrasena", "iloveyou1234", "teamo123456", "teamomucho12",
  "administrador", "administrador1", "bienvenido123", "abcdefghijkl", "abc123abc123", "qazwsxedcrfv",
  "impactoautomotriz", "impacto12345", "impacto123456", "automotriz123", "cuba12345678", "artemisa1234",
]);

const FILAS = ["qwertyuiopasdfghjklñzxcvbnm", "qwertyuiop", "asdfghjklñ", "zxcvbnm", "1234567890", "abcdefghijklmnñopqrstuvwxyz"];

/** ¿Es la clave una serie seguida (abcd…, 1234…, qwer…) o su inversa? */
function esSerie(s: string): boolean {
  if (s.length < 6) return false;
  return FILAS.some((fila) => fila.includes(s) || fila.split("").reverse().join("").includes(s))
    // Series numéricas de cualquier longitud, subiendo o bajando: 1234567890123…, 0987654321…
    || (/^\d+$/.test(s) && [1, 9].some((paso) => s.split("").every((c, i, a) => i === 0 || (Number(c) - Number(a[i - 1]) + 10) % 10 === paso)));
}

/** Previsible: común, una serie, un trozo corto repetido o casi sin variedad. */
export function esPrevisible(pw: string): boolean {
  const s = (pw ?? "").toLowerCase().replace(/\s+/g, "");
  if (!s) return true;
  if (COMUNES.has(s)) return true;
  if (/^(.{1,4})\1+$/.test(s)) return true; // aaaa…, abab…, 1231…
  if (new Set(s).size < 4) return true;
  return esSerie(s);
}

export type DatosCuenta = { email?: string | null; name?: string | null; phone?: string | null };

/** Trozos personales que no deben aparecer en la contraseña. */
function piezasPersonales(d: DatosCuenta): string[] {
  const piezas: string[] = [];
  const usuario = (d.email ?? "").toLowerCase().split("@")[0] ?? "";
  if (usuario.length >= 4) piezas.push(usuario);
  for (const parte of (d.name ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/\s+/)) {
    if (parte.length >= 4) piezas.push(parte);
  }
  const digitos = (d.phone ?? "").replace(/\D/g, "");
  if (digitos.length >= 6) piezas.push(digitos.slice(-8));
  return piezas;
}

export function contieneDatosPersonales(pw: string, d: DatosCuenta = {}): boolean {
  const s = (pw ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "");
  return piezasPersonales(d).some((p) => s.includes(p));
}

export type ReglaClave = "longitud" | "noComun" | "noPersonal";

/** Estado de cada regla, para pintar la lista de requisitos en vivo. */
export function revisarContrasena(pw: string, d: DatosCuenta = {}): { ok: boolean; reglas: Record<ReglaClave, boolean> } {
  const p = pw ?? "";
  const largo = [...p].length; // cuenta emojis y tildes como un carácter
  const reglas = {
    longitud: largo >= MIN_CLAVE && largo <= MAX_CLAVE,
    noComun: p.length > 0 && !esPrevisible(p),
    noPersonal: p.length > 0 && !contieneDatosPersonales(p, d),
  };
  return { ok: reglas.longitud && reglas.noComun && reglas.noPersonal, reglas };
}

/** Misma regla en cliente y servidor. */
export function esContrasenaValida(pw: string, d: DatosCuenta = {}): boolean {
  return revisarContrasena(pw, d).ok;
}

export type FuerzaPassword = "vacia" | "debil" | "media" | "fuerte";

/**
 * Fuerza orientativa. Manda la longitud y la variedad suma; lo que no cumple
 * la política se queda en débil. No es un requisito: solo orienta al cliente.
 */
export function medirFuerza(pw: string, d: DatosCuenta = {}): { nivel: FuerzaPassword; puntos: number } {
  const p = pw ?? "";
  if (!p) return { nivel: "vacia", puntos: 0 };
  if (!esContrasenaValida(p, d)) return { nivel: "debil", puntos: 1 };
  const largo = [...p].length;
  const tipos = [/[a-zñ]/, /[A-ZÑ]/, /\d/, /[^A-Za-zÑñ0-9]/].filter((r) => r.test(p)).length;
  // Válida = media. Fuerte con 16 o más caracteres (una frase) o con tres tipos.
  const puntos = 2 + (largo >= 16 ? 1 : 0) + (tipos >= 3 ? 1 : 0);
  const nivel: FuerzaPassword = puntos >= 3 ? "fuerte" : "media";
  return { nivel, puntos };
}
