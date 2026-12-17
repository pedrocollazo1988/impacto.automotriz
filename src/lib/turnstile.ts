import { HttpError } from "./auth";
import { textoMensaje, type IdiomaMensaje } from "./mensajes";
import { TURNSTILE_SITE_KEY, claveTurnstileValida } from "./turnstile-clave";

/**
 * Turnstile está activo cuando la web muestra el widget (site key válida),
 * igual que en el cliente, para que ambos lados pidan lo mismo.
 */
export const turnstileActivo = () => !!TURNSTILE_SITE_KEY;

/**
 * Valida el token de Cloudflare Turnstile en el servidor.
 *
 * Se omite si falta alguna de las dos claves o no tiene formato válido, para no
 * bloquear la tienda; producción debe definir NEXT_PUBLIC_TURNSTILE_SITE_KEY y
 * TURNSTILE_SECRET_KEY con los valores completos («0x…»).
 */
export async function requireTurnstile(req: Request, token?: string | null, idioma: IdiomaMensaje = "es") {
  // Sin site key válida la web no muestra el widget: no hay nada que validar.
  if (!TURNSTILE_SITE_KEY) return;
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!claveTurnstileValida(secret)) {
    // Clave secreta ausente o mal guardada en el hosting: se registra el fallo
    // pero no se bloquean los formularios de los clientes.
    console.error("Turnstile: TURNSTILE_SECRET_KEY falta o no tiene formato válido; se omite la comprobación.");
    return;
  }
  if (!token || token.length > 2048) throw new HttpError(400, textoMensaje("msg.captcha.requerido", idioma));

  const body = new URLSearchParams({ secret, response: token });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (ip) body.set("remoteip", ip);

  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body,
    cache: "no-store",
  }).catch(() => null);
  const j = r ? await r.json().catch(() => null) : null;
  if (!r?.ok || !j?.success) throw new HttpError(400, textoMensaje("msg.captcha.fallo", idioma));
}
