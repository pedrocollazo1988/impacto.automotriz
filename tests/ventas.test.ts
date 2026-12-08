import { describe, expect, it } from "vitest";
import { calcularKpis, periodoDe, resumirVentas, variacion, type PedidoVenta } from "@/lib/admin/ventas";

const base = (o: Partial<PedidoVenta>): PedidoVenta => ({
  id: "x", number: "2026-0001", createdAt: new Date("2026-12-01T15:00:00Z"), status: "PAID", paid: true, totalUsd: 100, discountUsd: 0, shippingUsd: 0,
  payment: "Tropipay", delivery: "Domicilio", province: "Artemisa", customerName: "A",
  items: [{ productId: 1, name: "Filtro", qty: 2, unitUsd: 50, category: "Filtros" }], ...o,
});

describe("resumen de ventas", () => {
  it("solo cuenta como ingreso lo cobrado y no cancelado", () => {
    const k = calcularKpis([
      base({}),
      base({ id: "b", paid: false, status: "PENDING_PAYMENT", totalUsd: 40 }),
      base({ id: "c", paid: true, status: "CANCELED", totalUsd: 70 }),
    ]);
    expect(k.revenue).toBe(100);
    expect(k.paidOrders).toBe(1);
    expect(k.pendingUsd).toBe(40);
    expect(k.pendingCount).toBe(1);
    expect(k.canceled).toBe(1);
    expect(k.units).toBe(4);
    expect(k.orders).toBe(3);
  });

  it("reparte por día en hora de Cuba y agrupa productos y categorías", () => {
    const p = periodoDe("custom", "2026-12-01", "2026-12-03");
    // 02:00 UTC del día 2 sigue siendo día 1 en Cuba (UTC-5).
    const r = resumirVentas([base({ createdAt: new Date("2026-12-02T02:00:00Z") }), base({ id: "b", createdAt: new Date("2026-12-03T12:00:00Z"), totalUsd: 30 })], p.inicio, p.fin);
    expect(r.serie.map((s) => s.key)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(r.serie[0].revenue).toBe(100);
    expect(r.serie[2].revenue).toBe(30);
    expect(r.productos[0]).toMatchObject({ productId: 1, units: 4 });
    expect(r.porCategoria[0]).toMatchObject({ label: "Filtros", usd: 200 });
    expect(r.porEstado.find((e) => e.status === "PAID")?.count).toBe(2);
  });

  it("el periodo anterior dura lo mismo", () => {
    const p = periodoDe("7", undefined, undefined, new Date("2026-12-08T18:00:00Z"));
    expect(p.desde).toBe("2026-12-02");
    expect(p.hasta).toBe("2026-12-08");
    expect(p.fin.getTime() - p.inicio.getTime()).toBe(p.anteriorFin.getTime() - p.anteriorInicio.getTime());
  });

  it("variación sin base no inventa porcentajes", () => {
    expect(variacion(10, 0)).toBeNull();
    expect(variacion(0, 0)).toBe(0);
    expect(variacion(15, 10)).toBeCloseTo(0.5);
  });
});
