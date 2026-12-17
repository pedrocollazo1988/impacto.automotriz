import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/auth";
import { errorHttp } from "@/lib/mensajes";
import { limit } from "@/lib/ratelimit";
import { COOKIE_ZONA, ZONA_MAX_AGE } from "@/lib/tiendas";

// Zona del visitante (provincia y municipio) para filtrar la tienda y ver las
// existencias de su sucursal. Solo se guarda el id del municipio, comprobado
// contra la base: la cookie no admite otro valor.
const Body = z.object({ municipalityId: z.number().int().positive().max(999_999) });

export const POST = handle(async (req: Request) => {
  await limit(req, "zona", 30, 60_000);
  const b = Body.parse(await req.json());
  const mun = await prisma.municipality.findUnique({ where: { id: b.municipalityId }, select: { id: true } });
  if (!mun) throw await errorHttp(422, "msg.zona.municipio");
  (await cookies()).set(COOKIE_ZONA, String(mun.id), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: ZONA_MAX_AGE,
  });
  return Response.json({ ok: true });
});

export const DELETE = handle(async () => {
  (await cookies()).delete(COOKIE_ZONA);
  return Response.json({ ok: true });
});
