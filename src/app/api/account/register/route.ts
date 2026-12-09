import { z } from "zod";
import { MAX_CLAVE, esContrasenaValida } from "@/lib/password-policy";
import { prisma } from "@/lib/prisma";
import { errorHttp, textoMensaje } from "@/lib/mensajes";
import { handle, HttpError } from "@/lib/auth";
import { limit } from "@/lib/ratelimit";
import { hashPassword, startCustomerSession, assertCustomerAuthConfigured } from "@/lib/customer-auth";
import { mailStatus } from "@/lib/mailer";
import { sendVerificationPin, sendWelcomeEmail } from "@/lib/verify";
import { requireTurnstile, turnstileActivo } from "@/lib/turnstile";
import { verifyCaptcha } from "@/lib/captcha";
import { consumeCaptchaToken } from "@/lib/captcha-use";
import { idiomaDeCliente } from "@/lib/i18n";

const Body = z.object({
  // Si un formulario antiguo no manda el nombre, se usa la parte del correo antes de la @.
  name: z.string().trim().max(120).optional(),
  email: z.string().email().max(160).transform((s) => s.toLowerCase()),
  phone: z.string().max(25).optional(),
  password: z.string().max(MAX_CLAVE * 4),
  marketing: z.boolean().default(false),
  acepto: z.boolean().refine((v) => v, "Debes aceptar la política de privacidad."),
  website: z.string().max(200).optional(),
  turnstileToken: z.string().max(2048).optional(),
  captchaToken: z.string().max(4096).optional(),
  captchaAnswer: z.string().max(64).optional(),
});

export const POST = handle(async (req: Request) => {
  assertCustomerAuthConfigured(); // antes de crear nada: sin APP_SECRET no se puede iniciar sesión
  // Sin servidor de correo la cuenta quedaría creada pero sin confirmar, y el
  // cliente no podría ni entrar ni volver a registrarse.
  if (!(await mailStatus()).configured) throw new HttpError(503, "MAIL_SIN_CONFIGURAR");
  await limit(req, "register", 5);
  const b0 = Body.parse(await req.json());
  const b = { ...b0, name: b0.name && b0.name.length >= 2 ? b0.name : b0.email.split("@")[0] };
  if (!esContrasenaValida(b.password, b)) throw new HttpError(400, "AUTH_PASSWORD_WEAK");
  if (turnstileActivo()) {
    await requireTurnstile(req, b.turnstileToken);
  } else if (!verifyCaptcha(b.captchaToken ?? "", b.captchaAnswer ?? "")) {
    throw await errorHttp(400, "codigo.invalido");
  }
  if (b.website) return Response.json({ ok: true, pin: true }); // honeypot: no se crea nada
  if (await prisma.customer.findUnique({ where: { email: b.email } })) throw await errorHttp(409, "cuenta.yaExiste");
  if (!turnstileActivo() && !(await consumeCaptchaToken(b.captchaToken ?? ""))) {
    throw await errorHttp(400, "codigo.usado");
  }

  // Cuenta nueva: el idioma del visitante es su preferencia desde ya.
  const lang = await idiomaDeCliente();
  const c = await prisma.customer.create({ data: { name: b.name, email: b.email, phone: b.phone, passwordHash: hashPassword(b.password), preferredLanguage: lang } });
  if (b.marketing) { // doble confirmación: queda PENDIENTE hasta que confirme su correo
    await prisma.subscriber.upsert({ where: { email: b.email }, create: { email: b.email, name: b.name, status: "PENDING", consentAt: new Date(), source: "registro", lang }, update: { lang } });
    await prisma.subscriber.updateMany({ where: { email: b.email, status: "UNSUBSCRIBED" }, data: { status: "PENDING", consentAt: new Date() } });
  }
  const [email] = await Promise.all([
    sendVerificationPin({ id: c.id, email: b.email, name: c.name }, lang),
    sendWelcomeEmail({ email: b.email, name: c.name }, lang).catch(() => null),
  ]);
  await startCustomerSession(c.id);
  return Response.json({ ok: true, pin: true, emailSent: email.ok, ...(email.ok ? {} : { emailError: textoMensaje("msg.registro.emailError", lang) }) });
});
