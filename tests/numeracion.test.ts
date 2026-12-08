import { describe, expect, it } from "vitest";
import { anioCuba, formatearCodigo, limpiarPrefijo, numeroPedido } from "@/lib/numeracion";

describe("numeración de pedidos por año", () => {
  it("usa el año de Cuba, no el UTC", () => {
    // 1 de enero 03:00 UTC = 31 de diciembre 22:00 en La Habana
    expect(anioCuba(new Date("2027-01-01T03:00:00Z"))).toBe(2026);
    expect(anioCuba(new Date("2027-01-01T05:00:00Z"))).toBe(2027);
  });
  it("formatea con prefijo y ceros a la izquierda", () => {
    expect(formatearCodigo(2026, 1)).toBe("2026-0001");
    expect(formatearCodigo(2026, 42, "IA-", 5)).toBe("IA-2026-00042");
    expect(formatearCodigo(2026, 12345, "", 4)).toBe("2026-12345");
  });
  it("limpia el prefijo", () => {
    expect(limpiarPrefijo(" ia_ 2/")).toBe("IA2");
    expect(limpiarPrefijo("impacto-automotriz")).toBe("IMPACTO-AUTO");
  });
  it("muestra el código del año y, en pedidos antiguos, el número interno", () => {
    expect(numeroPedido({ code: "2026-0007", number: 99 })).toBe("2026-0007");
    expect(numeroPedido({ code: null, number: 99 })).toBe("99");
  });
});
