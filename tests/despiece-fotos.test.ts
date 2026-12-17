import { describe, expect, it } from "vitest";
import { FOTOS_DESPIECE } from "@/lib/kvitova-media";
import { PARTS } from "@/lib/despiece-seed";

const fotos = Object.values(FOTOS_DESPIECE).flat();
const skus = new Set(PARTS.map((p) => p.sku));

// El encuadre recorta el blanco de la foto: si un punto quedara fuera, el
// cliente no podría tocarlo. Y cada referencia debe existir en el catálogo.
describe("despiece sobre fotos", () => {
  it.each(fotos.map((f) => [f.id, f] as const))("%s: puntos dentro del encuadre", (_id, f) => {
    const [x0, y0, x1, y1] = f.encuadre ?? [0, 0, 100, 100];
    expect(x0).toBeLessThan(x1);
    expect(y0).toBeLessThan(y1);
    for (const p of f.puntos) {
      expect(p.x).toBeGreaterThanOrEqual(x0 + 2);
      expect(p.x).toBeLessThanOrEqual(x1 - 2);
      expect(p.y).toBeGreaterThanOrEqual(y0 + 2);
      expect(p.y).toBeLessThanOrEqual(y1 - 2);
    }
  });

  it("cada referencia de un punto existe en el despiece", () => {
    const sueltas = fotos.flatMap((f) => f.puntos.map((p) => p.sku)).filter((s): s is string => !!s);
    expect(sueltas.filter((s) => !skus.has(s))).toEqual([]);
  });
});
