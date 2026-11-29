export type CuentaGoogle = { id: string; googleId: string | null } | null;

export type VinculoGoogle =
  | { accion: "actualizar"; id: string }
  | { accion: "crear" }
  | { accion: "rechazar" };

/**
 * Qué hacer con la cuenta que vuelve de Google. El `sub` es el identificador
 * estable de Google; el correo puede coincidir con una cuenta ya existente.
 * Si esa cuenta ya está atada a otro Google se rechaza: vincularla dejaría
 * entrar a quien controla el otro perfil.
 */
export function decidirVinculo(sub: string, porGoogleId: CuentaGoogle, porEmail: CuentaGoogle): VinculoGoogle {
  if (porGoogleId) return { accion: "actualizar", id: porGoogleId.id };
  if (!porEmail) return { accion: "crear" };
  if (porEmail.googleId && porEmail.googleId !== sub) return { accion: "rechazar" };
  return { accion: "actualizar", id: porEmail.id };
}

/** Destino tras entrar: solo rutas internas del sitio. */
export function destinoSeguro(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/")) return null;
  if (next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

/** ¿Hay credenciales de Google configuradas? Lo usan las vistas para enseñar el botón. */
export const googleConfigurado = () => Boolean(process.env.GOOGLE_CLIENT_ID);
