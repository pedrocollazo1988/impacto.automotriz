import { describe, expect, it } from "vitest";
import { claveTurnstileValida } from "@/lib/turnstile-clave";

describe("claveTurnstileValida", () => {
  it("acepta claves reales de Cloudflare", () => {
    expect(claveTurnstileValida("0x4AAAAAAGzqdp0qDBkzYCb5")).toBe(true);
    expect(claveTurnstileValida("0x4AAAAAAAAAAAAAAAAAAAAA_ab-c")).toBe(true);
  });
  it("rechaza valores mal guardados en el hosting", () => {
    for (const v of [undefined, null, "", "0", " 0 ", "4AAAAAAGzqdp0qDBkzYCb5", "0x123", "0x4AAA AAAGzqdp0qDBkzYCb5"]) {
      expect(claveTurnstileValida(v)).toBe(false);
    }
  });
});
