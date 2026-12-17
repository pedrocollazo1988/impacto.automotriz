import { prisma } from "@/lib/prisma";
import { audit, errorPanel, handle, requireAdmin } from "@/lib/auth";

// Avisos de reposición («avísame cuando vuelva»): el personal solo puede
// quitar los que ya no hacen falta. El correo sale solo al reponer existencias.
export const DELETE = handle(async (req: Request) => {
  const u = await requireAdmin(req, "products");
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) throw await errorPanel(400, "Aviso inválido", "Invalid alert");
  const a = await prisma.stockAlert.findUnique({ where: { id } });
  if (!a) throw await errorPanel(404, "Aviso no encontrado", "Alert not found");
  await prisma.stockAlert.delete({ where: { id } });
  await audit(u, "aviso-stock.eliminar", `${a.productId} · ${a.email}`);
  return Response.json({ ok: true });
});
