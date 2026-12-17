import { describe, expect, it } from "vitest";
import { normalizarRed } from "@/lib/menu-server";
import { buscarSeccion } from "@/lib/contenido";

describe("enlaces de redes sociales", () => {
  it("acepta perfiles de Instagram y Facebook, con o sin https", () => {
    expect(normalizarRed("instagram", "instagram.com/impacto")).toBe("https://instagram.com/impacto");
    expect(normalizarRed("instagram", "https://www.instagram.com/impacto/")).toBe("https://www.instagram.com/impacto/");
    expect(normalizarRed("facebook", "http://m.facebook.com/impacto")).toBe("https://m.facebook.com/impacto");
    expect(normalizarRed("facebook", "fb.com/impacto")).toBe("https://fb.com/impacto");
  });
  it("rechaza vacíos, otros dominios, la portada sin perfil y javascript:", () => {
    expect(normalizarRed("instagram", "")).toBe("");
    expect(normalizarRed("instagram", "https://facebook.com/impacto")).toBe("");
    expect(normalizarRed("facebook", "https://facebook.com.evil.com/x")).toBe("");
    expect(normalizarRed("facebook", "https://facebook.com/")).toBe("");
    expect(normalizarRed("instagram", "javascript:alert(1)")).toBe("");
  });
  it("el panel tiene la sección Redes sociales", () => {
    expect(buscarSeccion("contacto-redes")?.label).toBe("Contacto · redes sociales");
  });
});
