// Limpieza única del historial de clientes y pedidos (pedida por Pedro el 2026-12-08).
//
// Qué hace, en este orden:
//  1. Copia de seguridad: cada tabla afectada se copia entera a una tabla
//     respaldo_<ID>_<Tabla> dentro de la misma base. No se borra ninguna tabla.
//  2. Borra las FILAS de pedidos (con sus productos y entregas), los movimientos
//     de stock ligados a pedidos y los clientes con todo lo suyo (direcciones,
//     favoritos, garaje, reseñas, sesiones, enlaces y códigos de acceso).
//  3. Pone a 0 el uso de los cupones y la numeración del año vuelve a 0001.
//
// No toca: el stock de los productos (se queda como está), las cuentas del
// panel (StaffUser), productos, fotos, contenido, cupones, métodos de pago,
// ajustes, suscriptores ni avisos de stock. Tampoco elimina tablas ni relaciones.
//
// Se ejecuta una sola vez: deja la marca «limpieza.historial» en AuditLog con
// este ID y, si la encuentra, no repite. Uso: node scripts/limpiar-historial.mjs
import { PrismaClient } from "@prisma/client";

export const ID = "20261208";
const MARCA = "limpieza.historial";

// Tablas que se copian antes de borrar (todas las que pierden filas o cambian).
const RESPALDO = [
  "Order", "OrderItem", "OrderDelivery", "ProductMovement", "OrderSeries", "Coupon",
  "Customer", "Address", "WishlistItem", "GarageVehicle", "Review", "AuthToken", "OtpCode", "AuthSession",
];

// Orden de borrado: primero las filas que apuntan a otras.
const BORRADO = [
  ["OrderItem", ""],
  ["OrderDelivery", ""],
  ["ProductMovement", "WHERE `orderId` IS NOT NULL"],
  ["Order", ""],
  ["Review", ""],
  ["WishlistItem", ""],
  ["GarageVehicle", ""],
  ["Address", ""],
  ["AuthToken", ""],
  ["AuthSession", ""],
  ["OtpCode", ""],
  ["Customer", ""],
];

export async function limpiarHistorial(prisma = new PrismaClient()) {
  const hecha = await prisma.auditLog.count({ where: { action: MARCA, detail: { startsWith: ID } } });
  if (hecha > 0) {
    console.log(`[limpieza] la limpieza ${ID} ya se hizo antes: no se repite`);
    return { hecha: false };
  }
  const contar = async (t, where = "") =>
    Number((await prisma.$queryRawUnsafe(`SELECT COUNT(*) AS n FROM \`${t}\` ${where}`))[0].n);

  // 1) Copia de seguridad (CREATE TABLE … AS SELECT copia todas las filas).
  for (const t of RESPALDO) {
    const copia = `respaldo_${ID}_${t}`;
    const existe = Number((await prisma.$queryRawUnsafe(
      "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?", copia))[0].n);
    if (existe) throw new Error(`[limpieza] ya existe ${copia}: revisa antes de repetir (no se ha borrado nada)`);
    await prisma.$executeRawUnsafe(`CREATE TABLE \`${copia}\` AS SELECT * FROM \`${t}\``);
    const [a, b] = [await contar(t), await contar(copia)];
    if (a !== b) throw new Error(`[limpieza] la copia de ${t} no cuadra (${a} filas, copia ${b}): no se ha borrado nada`);
    console.log(`[limpieza] respaldo ${copia}: ${b} filas`);
  }

  // 2) y 3) Borrado de filas en una sola transacción: si algo falla, no se borra nada.
  const borradas = {};
  await prisma.$transaction(async (tx) => {
    for (const [t, where] of BORRADO) {
      borradas[t] = await tx.$executeRawUnsafe(`DELETE FROM \`${t}\` ${where}`);
    }
    await tx.$executeRawUnsafe("UPDATE `Coupon` SET `used` = 0");
    await tx.$executeRawUnsafe("UPDATE `OrderSeries` SET `next` = 1, `updatedBy` = 'limpieza'");
    const resumen = Object.entries(borradas).map(([t, n]) => `${t} ${n}`).join(", ");
    await tx.auditLog.create({
      data: { staffName: "sistema", action: MARCA, detail: `${ID} · copia en tablas respaldo_${ID}_* · borrado: ${resumen}`.slice(0, 500) },
    });
  }, { timeout: 120_000 });

  // El número interno de pedido vuelve a empezar (fuera de la transacción: es DDL).
  await prisma.$executeRawUnsafe("ALTER TABLE `Order` AUTO_INCREMENT = 1");
  console.log("[limpieza] filas borradas:", borradas);
  return { hecha: true, borradas };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const prisma = new PrismaClient();
  try { await limpiarHistorial(prisma); } finally { await prisma.$disconnect(); }
}
