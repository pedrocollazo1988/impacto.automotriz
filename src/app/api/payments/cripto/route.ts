import { z } from "zod";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { handle } from "@/lib/auth";
import { errorHttp } from "@/lib/mensajes";
import { canViewOrder } from "@/lib/order-access";
import { limit } from "@/lib/ratelimit";
import { elegirRed } from "@/lib/cripto-server";
import { RED_IDS } from "@/lib/cripto";

// El comprador elige red y token en la página del pedido: se le asigna la
// wallet de la tienda y el importe exacto que debe enviar.
export const POST = handle(async (req: Request) => {
  await limit(req, "cripto-red", 20);
  const b = z.object({
    orderId: z.string().max(40),
    t: z.string().max(200).optional(),
    red: z.enum(RED_IDS as [string, ...string[]]),
    token: z.enum(["USDT", "USDC"]),
  }).parse(await req.json());
  const o = await prisma.order.findUnique({ where: { id: b.orderId }, select: { id: true, customerId: true, customerEmail: true } });
  if (!o || !(await canViewOrder(o, b.t))) throw await errorHttp(404, "pago.noDisponible");
  try {
    const estado = await elegirRed(o.id, b.red as never, b.token);
    const qr = await QRCode.toString(estado.direccion, { type: "svg", margin: 1, width: 200 });
    return Response.json({ estado, qr });
  } catch (e) {
    if (e instanceof Error && (e.message === "pedido" || e.message === "red")) throw await errorHttp(409, "pago.noDisponible");
    throw e;
  }
});
