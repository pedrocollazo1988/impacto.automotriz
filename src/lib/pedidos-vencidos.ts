import { prisma } from "@/lib/prisma";
import { devolverATiendas } from "@/lib/tiendas-server";
import { leerReparto } from "@/lib/tiendas";
import { notifyBackInStock, sendTransactional } from "@/lib/mailer";
import { orderStatusEmail } from "@/lib/email-templates";
import { emailLang, emailT, orderStatusEmailLabel } from "@/lib/email-i18n";
import { orderToken } from "@/lib/order-access";
import { numeroPedido } from "@/lib/numeracion";
import { leerSeccion } from "@/lib/contenido-server";
import { leerPasarelas } from "@/lib/payment-gateways";
import { requiereContraEntrega } from "@/lib/pasarelas";
import { comprobarPago } from "@/lib/cripto-server";
import { PAGO_COORDINAR } from "@/lib/pagos-visibles";

/**
 * Pedro (dic 2026): un pedido que sigue sin pagar pasadas las horas del
 * carrito (24 por defecto, «carrito-config» en el panel) se anula solo y
 * devuelve sus unidades al almacén, igual que al cancelarlo a mano. No se
 * tocan los de pago contra entrega (se cobran al entregar).
 */
export async function horasDeReserva(): Promise<number> {
  const carrito = await leerSeccion("carrito-config").catch(() => null);
  const h = Number(carrito?.items.find((i) => i.titulo?.toLowerCase().includes("horas"))?.texto);
  return Number.isFinite(h) && h >= 1 ? Math.floor(h) : 24;
}

export async function anularPedidosVencidos(horas?: number): Promise<{ anulados: number }> {
  const h = horas ?? (await horasDeReserva());
  const limite = new Date(Date.now() - h * 60 * 60 * 1000);
  // Los de pago contra entrega se cobran al entregar: esos no caducan. Tampoco
  // los de «pago a coordinar»: la tienda acuerda el cobro con el cliente.
  const contraEntrega = (await leerPasarelas({ incluirArchivadas: true }).catch(() => []))
    .filter((p) => requiereContraEntrega(p)).map((p) => p.key);
  const vencidos = await prisma.order.findMany({
    where: { status: "PENDING_PAYMENT", paid: false, createdAt: { lt: limite }, paymentMethod: { notIn: [...contraEntrega, "CASH", PAGO_COORDINAR] } },
    include: { items: true },
    take: 50,
  });
  const base = (process.env.PUBLIC_URL ?? "https://impacto-automotriz.vercel.app").replace(/\/+$/, "");
  let anulados = 0;
  for (const o of vencidos) {
    // USDT/USDC: antes de anular, una última mirada a la blockchain por si el
    // pago llegó y nadie tenía la página del pedido abierta.
    if (await pagadoEnCripto(o.id)) continue;
    const reposiciones = new Map<number, { name: string; slug: string }>();
    // updateMany con la condición: si otro proceso (o el admin) ya lo tocó, no se repite.
    const hecho = await prisma.$transaction(async (tx) => {
      const r = await tx.order.updateMany({ where: { id: o.id, status: "PENDING_PAYMENT", paid: false }, data: { status: "CANCELED" } });
      if (!r.count) return false;
      for (const i of o.items) {
        const prod = await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.qty } }, select: { stock: true, sku: true, name: true, slug: true } });
        if (prod.stock - i.qty <= 0 && prod.stock > 0) reposiciones.set(i.productId, { name: prod.name, slug: prod.slug });
        if (i.variantId) await tx.productVariant.updateMany({ where: { id: i.variantId }, data: { stock: { increment: i.qty } } });
          await devolverATiendas(tx, i.productId, leerReparto(i.storeAlloc));
        await tx.productMovement.create({
          data: {
            productId: i.productId, variantId: i.variantId, productName: prod.name, sku: prod.sku,
            kind: "CANCELACION", delta: i.qty, stockBefore: prod.stock - i.qty, stockAfter: prod.stock,
            detail: `Pedido #${numeroPedido(o)} anulado: sin pagar en ${h} h · ${i.name}`, orderId: o.id, orderNumber: o.number,
            actor: "Sistema", source: "sistema",
          },
        });
      }
      if (o.couponCode) await tx.coupon.updateMany({ where: { code: o.couponCode, used: { gt: 0 } }, data: { used: { decrement: 1 } } });
      return true;
    });
    if (!hecho) continue;
    anulados++;
    for (const [productId, p] of reposiciones) await notifyBackInStock(String(productId), p.name, `${base}/producto/${p.slug}`).catch(() => {});
    if (o.customerEmail) {
      const lang = emailLang(o.lang);
      await sendTransactional(o.customerEmail, emailT(lang, "status.subject", { number: numeroPedido(o), status: orderStatusEmailLabel(lang, "CANCELED") }), orderStatusEmail({
        name: o.customerName, orderNumber: numeroPedido(o), status: "CANCELED",
        trackingUrl: `${base}/pedido/${o.id}?t=${orderToken(o.id)}`, lang,
      })).catch(() => {});
    }
  }
  return { anulados };
}

let ultimaRevision = 0;
/**
 * Revisión de paso, sin depender de un cron: como mucho una vez cada 10 min
 * por proceso, desde rutas que la tienda ya llama (precios del carrito, pago).
 */
export function revisarPedidosVencidos() {
  if (Date.now() - ultimaRevision < 10 * 60_000) return;
  ultimaRevision = Date.now();
  anularPedidosVencidos().catch((e) => console.error("anularPedidosVencidos", e));
}

async function pagadoEnCripto(orderId: string): Promise<boolean> {
  try {
    const fila = await prisma.cryptoPayment.findUnique({ where: { orderId }, select: { status: true } });
    if (!fila || fila.status !== "PENDING") return false;
    const r = await comprobarPago(orderId);
    return r.ok;
  } catch {
    return false; // si la blockchain no responde, se anula como siempre
  }
}
