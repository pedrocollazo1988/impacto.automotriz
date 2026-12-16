import { prisma } from "@/lib/prisma";

/**
 * Pedro (dic 2026): por ahora la tienda no enseña las pasarelas de pago
 * (Tropipay, QvaPay, USDT/USDC, transferencia…). Siguen en el código y en
 * Panel → Pagos, y se vuelven a mostrar con un interruptor de esa página.
 *
 * Mientras están ocultas, el pedido se crea como «Pago a coordinar»: la tienda
 * contacta al cliente para acordar cómo paga (efectivo al recibir,
 * transferencia…), y el pedido no se anula solo por falta de pago.
 *
 * El interruptor se guarda en una fila de ContentBlock (sin migración):
 * `visible = true` → se muestran los métodos. Sin fila → ocultos.
 */
export const CLAVE_PAGOS_TIENDA = "pagos-tienda";
export const PAGO_COORDINAR = "COORDINAR";
export const NOMBRE_PAGO_COORDINAR = "Pago a coordinar";

export async function pagosVisibles(): Promise<boolean> {
  const fila = await prisma.contentBlock
    .findUnique({ where: { key_lang: { key: CLAVE_PAGOS_TIENDA, lang: "es" } }, select: { visible: true } })
    .catch(() => null);
  return fila?.visible ?? false;
}

export async function fijarPagosVisibles(visible: boolean, quien = "") {
  await prisma.contentBlock.upsert({
    where: { key_lang: { key: CLAVE_PAGOS_TIENDA, lang: "es" } },
    create: { key: CLAVE_PAGOS_TIENDA, lang: "es", visible, title: "Métodos de pago en la tienda", updatedBy: quien },
    update: { visible, updatedBy: quien },
  });
}
