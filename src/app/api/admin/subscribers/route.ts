import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit, errorPanel, handle, requireAdmin } from "@/lib/auth";

// Suscriptores del boletín: alta manual (con permiso del cliente), cambio de
// estado (dar de baja o reactivar) y borrado definitivo si el cliente lo pide.

const Estado = z.enum(["PENDING", "ACTIVE", "UNSUBSCRIBED", "BOUNCED"]);
const Alta = z.object({
  email: z.string().trim().toLowerCase().email().max(160),
  name: z.string().trim().max(80).nullish(),
  provinceId: z.number().int().positive().nullish(),
  lang: z.enum(["es", "en"]).default("es"),
  /** El personal confirma que el cliente dio su permiso (RGPD / buenas prácticas). */
  consiente: z.literal(true),
});

export const POST = handle(async (req: Request) => {
  const u = await requireAdmin(req, "email");
  const b = Alta.parse(await req.json());
  const existe = await prisma.subscriber.findUnique({ where: { email: b.email } });
  if (existe) throw await errorPanel(409, "Ese correo ya está en la lista.", "That email is already on the list.");
  const s = await prisma.subscriber.create({
    data: { email: b.email, name: b.name || null, provinceId: b.provinceId ?? null, lang: b.lang, status: "ACTIVE", consentAt: new Date(), source: "panel" },
  });
  await audit(u, "suscriptor.alta", s.email);
  return Response.json({ ok: true, id: s.id });
});

export const PATCH = handle(async (req: Request) => {
  const u = await requireAdmin(req, "email");
  const b = z.object({ id: z.number().int().positive(), status: Estado }).parse(await req.json());
  const s = await prisma.subscriber.update({ where: { id: b.id }, data: { status: b.status } });
  await audit(u, "suscriptor.estado", `${s.email} → ${b.status}`);
  return Response.json({ ok: true });
});

export const DELETE = handle(async (req: Request) => {
  const u = await requireAdmin(req, "email");
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) throw await errorPanel(400, "Suscriptor inválido", "Invalid subscriber");
  const s = await prisma.subscriber.findUnique({ where: { id }, select: { email: true } });
  if (!s) throw await errorPanel(404, "Suscriptor no encontrado", "Subscriber not found");
  // Sus envíos de campañas se borran con él (onDelete: Cascade).
  await prisma.subscriber.delete({ where: { id } });
  await audit(u, "suscriptor.eliminar", s.email);
  return Response.json({ ok: true });
});
