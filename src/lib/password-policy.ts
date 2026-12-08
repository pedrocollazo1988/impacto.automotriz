// Política de contraseñas de los clientes, la misma en el navegador y en el
// servidor. Pensada para una tienda de recambios: fácil de cumplir y aun así
// dentro de lo que piden NIST SP 800-63B y OWASP ASVS 5.0 (mínimo 8):
//
//  · Solo dos reglas: al menos 8 caracteres (hasta 64) y que no sea una clave
//    de las más usadas ni una serie fácil (12345678, qwerty, aaaaaaaa…).
//  · Sin mezclas obligatorias de mayúsculas, números o símbolos.
//  · Se admite todo: espacios, tildes, eñes, emojis. No se recorta nada.
//  · Al iniciar sesión no se juzga la clave: solo al crearla o cambiarla.

export const MIN_CLAVE = 8;
export const MAX_CLAVE = 64;

/** Las claves más usadas en filtraciones (y sus versiones en español) que
 *  llegan a 8 caracteres. Las más cortas ya las frena la longitud. */
const COMUNES = new Set([
  "password", "password1", "password12", "password123", "passw0rd", "iloveyou", "iloveyou1", "sunshine",
  "princess", "football", "baseball", "superman", "whatever", "trustno1", "starwars", "welcome1",
  "qwerty123", "qwertyuiop", "1q2w3e4r", "1qaz2wsx", "zaq12wsx", "abc12345", "abcd1234", "a1b2c3d4",
  "contraseña", "contrasena", "contraseña1", "contrasena1", "contraseña123", "contrasena123",
  "micontraseña", "micontrasena", "teamo123", "teamomucho", "bienvenido", "administrador", "admin123",
  "impacto123", "impactoautomotriz", "automotriz", "cuba1234", "artemisa", "artemisa1",
]);

const FILAS = ["qwertyuiopasdfghjklñzxcvbnm", "qwertyuiop", "asdfghjklñ", "zxcvbnm", "1234567890", "abcdefghijklmnñopqrstuvwxyz"];

/** ¿Es la clave una serie seguida (abcd…, 1234…, qwer…) o su inversa? */
function esSerie(s: string): boolean {
  if (s.length < 6) return false;
  return FILAS.some((fila) => fila.includes(s) || fila.split("").reverse().join("").includes(s))
    // Series numéricas de cualquier longitud, subiendo o bajando: 123456789…, 0987654321…
    || (/^\d+$/.test(s) && [1, 9].some((paso) => s.split("").every((c, i, a) => i === 0 || (Number(c) - Number(a[i - 1]) + 10) % 10 === paso)));
}

/** Previsible: de las más usadas, una serie o un trozo corto repetido (aaaa…, abab…). */
export function esPrevisible(pw: string): boolean {
  const s = (pw ?? "").toLowerCase().replace(/\s+/g, "");
  if (!s) return true;
  return COMUNES.has(s) || /^(.{1,3})\1+$/.test(s) || esSerie(s);
}

/** Se mantiene por compatibilidad con quien pasa los datos de la cuenta; la
 *  política simple ya no los usa. */
export type DatosCuenta = { email?: string | null; name?: string | null; phone?: string | null };

export type ReglaClave = "longitud" | "noComun";

/** Estado de cada regla, para marcarla en vivo debajo del campo. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function revisarContrasena(pw: string, _d?: DatosCuenta): { ok: boolean; reglas: Record<ReglaClave, boolean> } {
  const p = pw ?? "";
  const largo = [...p].length; // cuenta emojis y tildes como un carácter
  const reglas = {
    longitud: largo >= MIN_CLAVE && largo <= MAX_CLAVE,
    noComun: p.length > 0 && !esPrevisible(p),
  };
  return { ok: reglas.longitud && reglas.noComun, reglas };
}

/** Misma regla en cliente y servidor. */
export function esContrasenaValida(pw: string, d?: DatosCuenta): boolean {
  return revisarContrasena(pw, d).ok;
}
