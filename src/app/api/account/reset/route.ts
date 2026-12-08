import crypto from "node:crypto";
import { z } from "zod";
import { MAX_CLAVE, esContrasenaValida } from "@/lib/password-policy";
import { prisma } from "@/lib/prisma";
import { errorHttp } from "@/lib/mensajes";
import { handle, HttpError } from "@/lib/auth";
import { limit } from "@/lib/ratelimit";
import { hashPassword } from "@/lib/customer-auth";
import { requireTurnstile } from "@/lib/turnstile";

export const POST = handle(async (req: Request) => {
  await limit(req, "reset", 5);
  const b = z.object({
    token: z.string().length(64),
    password: z.string().max(MAX_CLAVE * 4),
    turnstileToken: z.string().max(2048).optional(),
  }).parse(await req.json());
  if (!esContrasenaValida(b.password)) throw new HttpError(400, "AUTH_PASSWORD_WEAK");
  await requireTurnstile(req, b.turnstileToken);
  const r = await prisma.authToken.findUnique({ where: { tokenHash: crypto.createHash("sha256").update(b.token).digest("hex") } });
  if (!r || r.kind !== "RESET" || r.usedAt || r.expiresAt < new Date()) throw await errorHttp(400, "auth.enlaceInvalido");
  await prisma.$transaction([
    prisma.customer.update({ where: { id: r.customerId }, data: { passwordHash: hashPassword(b.password) } }),
    prisma.authToken.update({ where: { id: r.id }, data: { usedAt: new Date() } }),
  ]);
  return Response.json({ ok: true });
});
