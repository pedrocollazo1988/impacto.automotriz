import { describe, expect, it } from "vitest";
import { MIN_CLAVE, esContrasenaValida, medirFuerza } from "@/lib/password-policy";

describe("política de contraseñas", () => {
  it("exige el mínimo de caracteres", () => {
    expect(MIN_CLAVE).toBe(10);
    expect(esContrasenaValida("abc123456")).toBe(false);
    expect(esContrasenaValida("abc1234567")).toBe(true);
  });

  it("exige letra y número", () => {
    expect(esContrasenaValida("1234567890")).toBe(false);
    expect(esContrasenaValida("abcdefghij")).toBe(false);
    expect(esContrasenaValida("impacto2026")).toBe(true);
  });

  it("cuenta los espacios como caracteres, no los recorta", () => {
    expect(esContrasenaValida("           ")).toBe(false);
    expect(esContrasenaValida("  clave 1  ")).toBe(true);
  });

  it("rechaza la cadena vacía", () => {
    expect(esContrasenaValida("")).toBe(false);
  });
});

describe("fuerza de la contraseña", () => {
  it("no puntúa el campo vacío", () => {
    expect(medirFuerza("").nivel).toBe("vacia");
  });

  it("deja en débil lo corto, lo común y lo repetitivo", () => {
    expect(medirFuerza("abc").nivel).toBe("debil");
    expect(medirFuerza("1234567890").nivel).toBe("debil");
    expect(medirFuerza("password").nivel).toBe("debil");
    expect(medirFuerza("aaaaaaaaaaaa").nivel).toBe("debil");
    expect(medirFuerza("qwerty123456").nivel).toBe("debil");
    expect(medirFuerza("abcdefghij").nivel).toBe("debil");
  });

  it("sube a media con 10 caracteres y dos tipos", () => {
    expect(medirFuerza("moto verde 26").nivel).toBe("media");
    expect(medirFuerza("MotoVerde26").nivel).toBe("media");
  });

  it("llega a fuerte con 14 caracteres y tres tipos", () => {
    expect(medirFuerza("Moto-Verde-2026").nivel).toBe("fuerte");
    expect(medirFuerza("Impacto2026!ok").nivel).toBe("fuerte");
  });

  it("no premia una contraseña larga pero común", () => {
    expect(medirFuerza("impacto123").nivel).toBe("debil");
  });
});
