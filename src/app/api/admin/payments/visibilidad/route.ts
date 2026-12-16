import { z } from "zod";
import { audit, handle, requireAdmin } from "@/lib/auth";
import { fijarPagosVisibles, pagosVisibles } from "@/lib/pagos-visibles";

// Interruptor de Panel → Pagos: enseñar o no los métodos de pago en la tienda.
export const GET = handle(async (req: Request) => {
  await requireAdmin(req, "payments");
  return Response.json({ visible: await pagosVisibles() });
});

export const POST = handle(async (req: Request) => {
  const u = await requireAdmin(req, "payments");
  const { visible } = z.object({ visible: z.boolean() }).parse(await req.json());
  await fijarPagosVisibles(visible, u.name);
  await audit(u, "payments.visibility", visible ? "Métodos de pago visibles en la tienda" : "Métodos de pago ocultos en la tienda (pago a coordinar)");
  return Response.json({ visible });
});
