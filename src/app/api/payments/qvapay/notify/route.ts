import { prisma } from "@/lib/prisma";
import { invoiceStatus } from "@/lib/qvapay";
import { porClave } from "@/lib/payment-gateways";
import { sendTransactional } from "@/lib/mailer";
import { orderStatusEmail } from "@/lib/email-templates";
import { emailLang, emailT } from "@/lib/email-i18n";
import { orderToken } from "@/lib/order-access";
import { numeroPedido } from "@/lib/numeracion";

// Webhook de QvaPay: NO se confía en el cuerpo; se vuelve a consultar el estado de la factura y se compara el importe.
export async function POST(req: Request) {
  const p = await req.json().catch(() => null);
  const orderId = String(p?.remote_id ?? "");
  const order = orderId ? await prisma.order.findUnique({ where: { id: orderId } }) : null;
  if (!order || !order.providerRef) return new Response("Not found", { status: 404 });
  const gw = await porClave(order.paymentMethod);
  if (!gw || gw.provider !== "qvapay") return new Response("Not found", { status: 404 });
  if (order.paid) return Response.json({ ok: true });
  const c = { ...(gw.creds ?? {}), ...(gw.config ?? {}) };
  if (!gw.enabled || gw.archived || !c.appId || !c.appSecret) return new Response("Gateway disabled", { status: 503 });
  try {
    const s = await invoiceStatus(order.providerRef, { appId: c.appId, appSecret: c.appSecret });
    if (!s.paid) return Response.json({ ok: true, paid: false });
    if (Math.abs(s.amount - Number(order.totalUsd)) > 0.01) return new Response("Amount mismatch", { status: 422 });
    await prisma.order.update({ where: { id: order.id }, data: { paid: true, paidAt: new Date(), status: "PAID" } });
    const lang = emailLang(order.lang);
    await sendTransactional(order.customerEmail, emailT(lang, "status.subject", { number: numeroPedido(order), status: emailT(lang, "status.PAID") }), orderStatusEmail({
      name: order.customerName, orderNumber: numeroPedido(order), status: "PAID",
      trackingUrl: `${process.env.PUBLIC_URL}/pedido/${order.id}?t=${orderToken(order.id)}`, lang,
    })).catch(() => null);
    return Response.json({ ok: true });
  } catch { return new Response("Verification failed", { status: 502 }); }
}
