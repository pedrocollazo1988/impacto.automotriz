import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ product: { findMany: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
import { priceCart } from "@/lib/pricing";

const producto = (stock: number, varianteStock: number, active = true) => ({
  id: 1, slug: "producto", name: "Producto", priceUsd: 10, stock, images: [], active,
  variants: [{ id: 5, name: "Opción", priceUsd: null, stock: varianteStock, image: null, active: true }],
});

describe("priceCart", () => {
  beforeEach(() => db.product.findMany.mockReset());

  it("usa el menor stock entre producto y variante", async () => {
    db.product.findMany.mockResolvedValue([producto(2, 10)]);
    const r = await priceCart([{ productId: 1, variantId: 5, qty: 3 }]);
    expect(r.lines[0]).toMatchObject({ stock: 2, ok: false });
    expect(r.allOk).toBe(false);
  });

  it("acepta la cantidad cuando cabe en el stock efectivo", async () => {
    db.product.findMany.mockResolvedValue([producto(10, 2)]);
    const r = await priceCart([{ productId: 1, variantId: 5, qty: 2 }]);
    expect(r.lines[0]).toMatchObject({ stock: 2, ok: true });
    expect(r.allOk).toBe(true);
  });

  it("devuelve la línea de un producto que ya no existe para poder quitarlo", async () => {
    db.product.findMany.mockResolvedValue([]);
    const r = await priceCart([{ productId: 99, variantId: null, qty: 1 }]);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toMatchObject({ productId: 99, disponible: false, ok: false, totalUsd: 0 });
    expect(r.subtotalUsd).toBe(0);
    expect(r.allOk).toBe(false);
  });

  it("marca no disponible si el carrito no eligió la variante obligatoria", async () => {
    db.product.findMany.mockResolvedValue([producto(10, 5)]);
    const r = await priceCart([{ productId: 1, variantId: null, qty: 1 }]);
    expect(r.lines[0]).toMatchObject({ disponible: false, ok: false });
    expect(r.allOk).toBe(false);
  });

  it("conserva nombre y foto de un producto retirado para poder identificarlo", async () => {
    db.product.findMany.mockResolvedValue([producto(10, 5, false)]);
    const r = await priceCart([{ productId: 1, variantId: null, qty: 1 }]);
    expect(r.lines[0]).toMatchObject({ productId: 1, disponible: false, slug: "producto", name: "Producto", unitUsd: 0 });
    expect(r.subtotalUsd).toBe(0);
  });

  it("marca no disponible si la variante ya no está activa", async () => {
    db.product.findMany.mockResolvedValue([producto(10, 5)]);
    const r = await priceCart([{ productId: 1, variantId: 404, qty: 1 }]);
    expect(r.lines[0]).toMatchObject({ productId: 1, variantId: 404, disponible: false });
    expect(r.allOk).toBe(false);
  });
});
