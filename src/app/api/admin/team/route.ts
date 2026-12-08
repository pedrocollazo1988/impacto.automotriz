import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit, handle, requireAdmin, errorPanel, textoPanel } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { esContrasenaValida } from "@/lib/password-policy";

export const GET = handle(async (req: Request) => {
  await requireAdmin(req, "team");
  return Response.json(await prisma.staffUser.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, email: true, name: true, role: true, active: true, lastLoginAt: true } }));
});

const Body = z.object({
  id: z.string().optional(), email: z.string().email().transform((s) => s.toLowerCase()), name: z.string().min(2).max(80),
  role: z.enum(["ADMIN", "MANAGER", "SALES", "WAREHOUSE"]), active: z.boolean().default(true), password: z.string().max(256).optional(),
});
export const POST = handle(async (req: Request) => {
  const me = await requireAdmin(req, "team");
  const { id, password, ...d } = Body.parse(await req.json());
  // El equipo sigue la misma política que los clientes (12 a 64, no común, sin su nombre ni correo).
  if (password && !esContrasenaValida(password, { email: d.email, name: d.name })) {
    throw await errorPanel(400, "La contraseña debe tener entre 12 y 64 caracteres, no ser común ni una serie y no incluir el nombre ni el correo", "The password must be 12 to 64 characters, not common or a sequence, and must not include the name or email");
  }
  if (!id) {
    if (!password) throw await errorPanel(400, "Indica una contraseña inicial (mínimo 12 caracteres)", "Enter an initial password (at least 12 characters)");
    const row = await prisma.staffUser.create({ data: { ...d, passwordHash: hashPassword(password) } });
    await audit(me, "equipo.crear", `${row.email} (${row.role})`);
    return Response.json({ id: row.id });
  }
  const cur = await prisma.staffUser.findUniqueOrThrow({ where: { id } });
  const losingAdmin = cur.role === "ADMIN" && cur.active && (d.role !== "ADMIN" || !d.active);
  if (losingAdmin && (await prisma.staffUser.count({ where: { role: "ADMIN", active: true } })) <= 1) throw await errorPanel(409, "Debe quedar al menos un administrador activo", "At least one active administrator must remain");
  await prisma.staffUser.update({ where: { id }, data: { ...d, ...(password ? { passwordHash: hashPassword(password) } : {}) } });
  await audit(me, "equipo.editar", `${d.email} (${d.role}${d.active ? "" : await textoPanel(", desactivado", ", deactivated")}${password ? await textoPanel(", nueva clave", ", new password") : ""})`);
  return Response.json({ ok: true });
});
