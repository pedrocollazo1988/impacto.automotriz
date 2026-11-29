import { describe, expect, it } from "vitest";
import { cantidadPermitida, leerCarrito, normalizarCarrito } from "@/lib/cart";

describe("cantidadPermitida", () => {
  it("no supera el stock", () => {
    expect(cantidadPermitida(5, 3)).toBe(3);
  });
  it("conserva la cantidad si hay stock suficiente", () => {
    expect(cantidadPermitida(2, 10)).toBe(2);
  });
  it("no permite cantidades negativas", () => {
    expect(cantidadPermitida(-1, 10)).toBe(0);
  });
  it("respeta el máximo del carrito", () => {
    expect(cantidadPermitida(200, 300)).toBe(99);
  });
});

// Un carrito que no se puede leer es un carrito perdido: el visitante ve el
// icono con unidades pero la vista vacía y no tiene con qué vaciarlo.
describe("normalizarCarrito", () => {
  it("lee la forma actual", () => {
    expect(normalizarCarrito([{ productId: 7, qty: 2 }])).toEqual([{ productId: 7, variantId: null, qty: 2 }]);
  });

  it("recupera carritos con números guardados como texto", () => {
    expect(normalizarCarrito([{ productId: "7", qty: "2", variantId: "3" }])).toEqual([{ productId: 7, variantId: 3, qty: 2 }]);
  });

  it("descarta basura sin romper el resto", () => {
    expect(normalizarCarrito([null, { productId: 0, qty: 1 }, { productId: 5, qty: "x" }, { productId: 6, qty: 1 }]))
      .toEqual([{ productId: 6, variantId: null, qty: 1 }]);
  });

  it("junta líneas repetidas y respeta el máximo", () => {
    expect(normalizarCarrito([{ productId: 9, qty: 60 }, { productId: 9, qty: 60 }])).toEqual([{ productId: 9, variantId: null, qty: 99 }]);
  });

  it("tolera valores que no son lista", () => {
    expect(normalizarCarrito(null)).toEqual([]);
    expect(normalizarCarrito({ productId: 1, qty: 1 })).toEqual([]);
  });
});

describe("leerCarrito", () => {
  it("cuenta las entradas que no se pueden leer", () => {
    const r = leerCarrito([null, { productId: 0, qty: 1 }, { productId: 5, qty: "x" }, { productId: 6, qty: 1 }]);
    expect(r.items).toEqual([{ productId: 6, variantId: null, qty: 1 }]);
    expect(r.descartadas).toBe(3);
  });

  it("no cuenta como descartada una línea que solo se junta con otra", () => {
    const r = leerCarrito([{ productId: 9, qty: 1 }, { productId: 9, qty: 2 }]);
    expect(r.items).toEqual([{ productId: 9, variantId: null, qty: 3 }]);
    expect(r.descartadas).toBe(0);
  });

  it("avisa cuando lo guardado no es una lista", () => {
    expect(leerCarrito({ productId: 3, qty: 1 })).toEqual({ items: [], descartadas: 1 });
  });

  it("un carrito vacío no es un problema", () => {
    expect(leerCarrito(null)).toEqual({ items: [], descartadas: 0 });
    expect(leerCarrito([])).toEqual({ items: [], descartadas: 0 });
  });
});
