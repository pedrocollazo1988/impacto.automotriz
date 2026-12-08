import type { Prisma, PrismaClient } from "@prisma/client";

// Numeración de pedidos por año: 2026-0001, 2026-0002… y el 1 de enero (hora
// de Cuba) vuelve a 0001. El número se toma dentro de la misma transacción que
// crea el pedido: la fila del año queda bloqueada al incrementarla, así dos
// compras simultáneas nunca reciben el mismo número. Los números no se
// reutilizan: un pedido cancelado conserva el suyo.

export const ZONA_CUBA = "America/Havana";
export const CIFRAS_MIN = 3;
export const CIFRAS_MAX = 8;
export const PREFIJO_MAX = 12;

type Tx = Prisma.TransactionClient | PrismaClient;

/** Año de una fecha en hora de Cuba. */
export function anioCuba(d: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: ZONA_CUBA, year: "numeric" }).format(d));
}

/** Limpia el prefijo: solo letras, cifras y guiones, como mucho 12 caracteres. */
export function limpiarPrefijo(p: string): string {
  return p.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, PREFIJO_MAX);
}

/** Código visible: prefijo + año + guion + número con ceros a la izquierda. */
export function formatearCodigo(year: number, seq: number, prefix = "", digits = 4): string {
  return `${prefix}${year}-${String(seq).padStart(digits, "0")}`;
}

/** Número que se muestra de un pedido: su código anual o, si es anterior, el interno. */
export function numeroPedido(o: { code?: string | null; number: number }): string {
  return o.code || String(o.number);
}

/**
 * Crea la fila del año si falta, copiando el formato del último año configurado.
 * Llamar FUERA de la transacción del pedido (con el cliente normal): el INSERT
 * IGNORE se confirma al momento y así dos compras simultáneas a principio de
 * año no se bloquean entre sí.
 */
export async function asegurarSerie(db: PrismaClient, year: number) {
  await db.$executeRaw`
    INSERT IGNORE INTO \`OrderSeries\` (\`year\`, \`next\`, \`prefix\`, \`digits\`, \`updatedAt\`, \`updatedBy\`)
    SELECT ${year}, 1,
      COALESCE((SELECT \`prefix\` FROM \`OrderSeries\` WHERE \`year\` < ${year} ORDER BY \`year\` DESC LIMIT 1), ''),
      COALESCE((SELECT \`digits\` FROM \`OrderSeries\` WHERE \`year\` < ${year} ORDER BY \`year\` DESC LIMIT 1), 4),
      NOW(3), 'sistema'`;
  return db.orderSeries.findUniqueOrThrow({ where: { year } });
}

/**
 * Reserva el siguiente número del año dentro de la transacción del pedido.
 * Antes hay que llamar a asegurarSerie (fuera de la transacción).
 */
export async function siguienteNumero(tx: Tx, year: number) {
  // UPDATE … SET next = next + 1 bloquea la fila hasta el final de la transacción:
  // las compras simultáneas esperan su turno y nunca repiten número. Si la
  // transacción falla, el número no se gasta.
  const s = await tx.orderSeries.update({ where: { year }, data: { next: { increment: 1 } } });
  const seq = s.next - 1;
  return { year, seq, code: formatearCodigo(year, seq, s.prefix, s.digits) };
}

/** Último número usado en un año (0 si aún no hay pedidos). */
export async function ultimoUsado(tx: Tx, year: number): Promise<number> {
  const r = await tx.order.aggregate({ where: { year }, _max: { seq: true } });
  return r._max.seq ?? 0;
}
