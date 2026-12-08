import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit, handle, requireAdmin, errorPanel } from "@/lib/auth";
import { CIFRAS_MAX, CIFRAS_MIN, PREFIJO_MAX, anioCuba, asegurarSerie, formatearCodigo, limpiarPrefijo, ultimoUsado } from "@/lib/numeracion";

// Numeración de pedidos del año en curso (hora de Cuba): formato y siguiente número.
async function estado() {
  const year = anioCuba();
  const s = await asegurarSerie(prisma, year);
  const ultimo = await ultimoUsado(prisma, year);
  const ultimoPedido = ultimo
    ? await prisma.order.findFirst({ where: { year, seq: ultimo }, select: { id: true, code: true, createdAt: true } })
    : null;
  return {
    year, prefix: s.prefix, digits: s.digits, next: s.next, lastUsed: ultimo,
    lastCode: ultimoPedido?.code ?? null, lastAt: ultimoPedido?.createdAt ?? null,
    preview: formatearCodigo(year, s.next, s.prefix, s.digits),
    updatedAt: s.updatedAt, updatedBy: s.updatedBy,
  };
}

export const GET = handle(async (req: Request) => {
  await requireAdmin(req, "content");
  return Response.json(await estado());
});

const Body = z.object({
  prefix: z.string().max(PREFIJO_MAX * 2).transform(limpiarPrefijo),
  digits: z.number().int().min(CIFRAS_MIN).max(CIFRAS_MAX),
  next: z.number().int().min(1).max(99_999_999),
});

export const PUT = handle(async (req: Request) => {
  const u = await requireAdmin(req, "content");
  if (u.role !== "ADMIN" && u.role !== "MANAGER") throw await errorPanel(403, "Solo un administrador o gerente puede cambiar la numeración.", "Only an administrator or manager can change the numbering.");
  const b = Body.parse(await req.json());
  const year = anioCuba();
  // En una transacción con la fila bloqueada: así nadie compra entre la comprobación y el cambio.
  await asegurarSerie(prisma, year);
  const antes = await prisma.$transaction(async (tx) => {
    const s = await tx.$queryRaw<{ next: number }[]>`SELECT \`next\` FROM \`OrderSeries\` WHERE \`year\` = ${year} FOR UPDATE`;
    const ultimo = await ultimoUsado(tx, year);
    if (b.next <= ultimo) {
      throw await errorPanel(409, `El siguiente número debe ser mayor que el último usado (${ultimo}): los números no se repiten.`, `The next number must be greater than the last one used (${ultimo}): numbers are never reused.`);
    }
    const prev = await tx.orderSeries.findUniqueOrThrow({ where: { year } });
    await tx.orderSeries.update({ where: { year }, data: { prefix: b.prefix, digits: b.digits, next: b.next, updatedBy: u.name } });
    return { ...prev, next: Number(s[0]?.next ?? prev.next) };
  });
  await audit(u, "numeracion.cambiar", `${year}: ${formatearCodigo(year, antes.next, antes.prefix, antes.digits)} → ${formatearCodigo(year, b.next, b.prefix, b.digits)}`);
  return Response.json(await estado());
});
