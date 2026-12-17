import { beforeEach, describe, expect, it, vi } from "vitest";

// Un pedido sin pagar pasadas las horas del carrito se anula y devuelve sus
// unidades; los de pago contra entrega no se tocan.
const { db, correos } = vi.hoisted(() => {
  const db = {
    pedidos: [] as Record<string, unknown>[],
    where: null as unknown,
    stock: new Map<number, number>(),
    movimientos: [] as Record<string, unknown>[],
    estados: new Map<string, string>(),
  };
  return { db, correos: vi.fn(async () => {}) };
});

const tx = {
  order: { updateMany: vi.fn(async ({ where, data }: { where: { id: string }; data: { status: string } }) => {
    if (db.estados.get(where.id) !== "PENDING_PAYMENT") return { count: 0 };
    db.estados.set(where.id, data.status); return { count: 1 };
  }) },
  product: { update: vi.fn(async ({ where, data }: { where: { id: number }; data: { stock: { increment: number } } }) => {
    const s = (db.stock.get(where.id) ?? 0) + data.stock.increment; db.stock.set(where.id, s);
    return { stock: s, sku: "SKU", name: "Pieza", slug: "pieza" };
  }) },
  productVariant: { updateMany: vi.fn(async () => ({ count: 1 })) },
  productMovement: { create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { db.movimientos.push(data); }) },
  coupon: { updateMany: vi.fn(async () => ({ count: 1 })) },
};

// Las tiendas tienen sus propias pruebas (tests/tiendas.test.ts); aquí no hay tabla Store.
vi.mock("@/lib/tiendas-server", () => ({
  cuadrarTiendas: vi.fn(async () => {}), fijarExistenciasTiendas: vi.fn(async () => 0),
  hayTiendas: vi.fn(async () => false), devolverATiendas: vi.fn(async () => {}),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    order: { findMany: vi.fn(async (q: { where: unknown }) => { db.where = q.where; return db.pedidos; }) },
    $transaction: async (fn: (t: typeof tx) => unknown) => fn(tx),
  },
}));
vi.mock("@/lib/mailer", () => ({ notifyBackInStock: vi.fn(async () => {}), sendTransactional: correos }));
vi.mock("@/lib/email-templates", () => ({ orderStatusEmail: () => "<html>" }));
vi.mock("@/lib/order-access", () => ({ orderToken: () => "tok" }));
vi.mock("@/lib/contenido-server", () => ({ leerSeccion: async () => null }));
vi.mock("@/lib/payment-gateways", () => ({
  leerPasarelas: async () => [
    { key: "EFECTIVO", provider: "manual", config: { requiereContraEntrega: "true" } },
    { key: "TRANSFER", provider: "manual", config: {} },
  ],
}));

import { anularPedidosVencidos } from "@/lib/pedidos-vencidos";

beforeEach(() => {
  db.stock = new Map([[7, 0]]);
  db.movimientos = [];
  db.estados = new Map([["o1", "PENDING_PAYMENT"]]);
  db.pedidos = [{ id: "o1", number: 15, sequenceNumber: null, status: "PENDING_PAYMENT", couponCode: null, customerEmail: "a@b.co", customerName: "Ana", lang: "es", items: [{ productId: 7, variantId: null, qty: 2, name: "Pastillas" }] }];
  correos.mockClear();
});

describe("anularPedidosVencidos", () => {
  it("anula el pedido vencido y devuelve sus unidades", async () => {
    const r = await anularPedidosVencidos(24);
    expect(r.anulados).toBe(1);
    expect(db.estados.get("o1")).toBe("CANCELED");
    expect(db.stock.get(7)).toBe(2);
    expect(db.movimientos[0]).toMatchObject({ kind: "CANCELACION", delta: 2, source: "sistema" });
    expect(correos).toHaveBeenCalledOnce();
  });

  it("solo busca pedidos sin pagar más antiguos que el límite y deja fuera el pago contra entrega", async () => {
    const antes = Date.now();
    await anularPedidosVencidos(24);
    const w = db.where as { status: string; paid: boolean; createdAt: { lt: Date }; paymentMethod: { notIn: string[] } };
    expect(w.status).toBe("PENDING_PAYMENT");
    expect(w.paid).toBe(false);
    expect(antes - w.createdAt.lt.getTime()).toBeGreaterThanOrEqual(24 * 3600_000 - 1000);
    expect(w.paymentMethod.notIn).toEqual(expect.arrayContaining(["EFECTIVO", "CASH"]));
    expect(w.paymentMethod.notIn).not.toContain("TRANSFER");
  });

  it("no devuelve unidades dos veces si el pedido ya cambió de estado", async () => {
    db.estados.set("o1", "PAID");
    const r = await anularPedidosVencidos(24);
    expect(r.anulados).toBe(0);
    expect(db.stock.get(7)).toBe(0);
  });
});
