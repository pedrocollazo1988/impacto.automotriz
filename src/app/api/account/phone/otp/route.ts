import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/auth";
import { limit, limitKey } from "@/lib/ratelimit";
import { normalizarTelefono } from "@/lib/phone";
import { canalDeEntrega, crearOtp, enmascararCorreo, enviarOtpCorreo, OTP_MAX_POR_HORA, type PropositoOtp } from "@/lib/otp";
import { errorOtp, errorJson } from "@/lib/otp-http";
import { estadoSms, proveedorSms } from "@/lib/sms";
import { requireTurnstile, turnstileActivo } from "@/lib/turnstile";
import { idiomaDeCliente } from "@/lib/i18n";
import { googleConfigurado } from "@/lib/google";

const Body = z.object({
  phone: z.string().min(4).max(30),
  purpose: z.enum(["login", "reset"]).default("login"),
  turnstileToken: z.string().max(2048).optional(),
});

/**
 * El formulario de acceso consulta aquí si puede ofrecer el teléfono y por
 * dónde llega el código: SMS si hay proveedor real, correo si solo hay SMTP.
 */
export const GET = handle(async () => {
  const { listo, proveedor } = estadoSms();
  const canal = await canalDeEntrega();
  return Response.json({ disponible: canal !== null, canal, proveedor: canal === "email" ? "email" : proveedor, smsListo: listo, google: googleConfigurado() });
});

/**
 * Pide (o reenvía) un código para entrar o restablecer la contraseña. Sin
 * proveedor de SMS el código viaja al correo de la cuenta: el número
 * identifica al cliente y el correo demuestra que la petición es suya.
 */
export const POST = handle(async (req: Request) => {
  try {
    await limit(req, "otp-request", 8);
    const canal = await canalDeEntrega();
    if (!canal) return errorJson("AUTH_SIN_CANAL", 503);
    const b = Body.parse(await req.json());
    if (turnstileActivo()) await requireTurnstile(req, b.turnstileToken);

    const telefono = normalizarTelefono(b.phone);
    if (!telefono) return errorJson("AUTH_PHONE_INVALID", 400);

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    await limitKey(telefono, "otp-number", OTP_MAX_POR_HORA, 3600_000);
    await limit(req, "otp-ip", OTP_MAX_POR_HORA * 2, 3600_000);

    const c = await prisma.customer.findUnique({
      where: { phoneE164: telefono },
      select: { id: true, name: true, email: true, phoneVerifiedAt: true, preferredLanguage: true },
    });
    const purpose: PropositoOtp = b.purpose === "reset" ? "reset" : c?.phoneVerifiedAt ? "login" : "register";
    const lang = await idiomaDeCliente(c?.preferredLanguage);

    if (canal === "sms") {
      const { codigo } = await crearOtp({ identifier: telefono, channel: "sms", purpose, customerId: c?.id, ip });

      let debugCode: string | undefined;
      if (c) {
        const envio = await proveedorSms().enviarCodigo({ to: telefono, codigo, lang });
        if (!envio.ok) return errorJson("AUTH_SMS_SEND_FAILED", 502);
        debugCode = envio.debugCode;
      }

      return Response.json({ ok: true, retryAfter: 60, via: "sms", ...(debugCode ? { debugCode } : {}) });
    }

    if (!c) return errorJson("AUTH_PHONE_UNKNOWN", 400);
    if (!c.email) return errorJson("AUTH_EMAIL_MISSING", 400);

    const envio = await enviarOtpCorreo({ email: c.email, telefono, nombre: c.name, lang, purpose, customerId: c.id, ip });
    if (!envio.ok) return errorJson("AUTH_EMAIL_SEND_FAILED", 502);

    return Response.json({ ok: true, retryAfter: 60, via: "email", enviadoA: enmascararCorreo(c.email) });
  } catch (e) {
    const r = errorOtp(e);
    if (r) return r;
    throw e;
  }
});
