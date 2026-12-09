import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/auth";
import { errorHttp } from "@/lib/mensajes";
import { canViewOrder } from "@/lib/order-access";
import { limit, limitKey } from "@/lib/ratelimit";
import { comprobarPago } from "@/lib/cripto-server";

// Comprueba en la blockchain si el pago del pedido ya llegó. La página del
// pedido lo llama sola cada poco; con `tx` verifica el hash que pega el cliente.
export const POST = handle(async (req: Request) => {
  await limit(req, "cripto-comprobar", 30);
  const b = z.object({
    orderId: z.string().max(40),
    t: z.string().max(200).optional(),
    tx: z.string().max(100).optional(),
  }).parse(await req.json());
  const o = await prisma.order.findUnique({ where: { id: b.orderId }, select: { id: true, customerId: true, customerEmail: true } });
  if (!o || !(await canViewOrder(o, b.t))) throw await errorHttp(404, "pago.noDisponible");
  // Por pedido, para no gastar la cuota de las API públicas de la blockchain.
  await limitKey(o.id, "cripto-pedido", 12);
  const r = await comprobarPago(o.id, b.tx?.trim() || undefined);
  return Response.json(r);
});
