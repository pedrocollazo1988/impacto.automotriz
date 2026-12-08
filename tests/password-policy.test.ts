import { describe, expect, it } from "vitest";
import { MAX_CLAVE, MIN_CLAVE, esContrasenaValida, esPrevisible, medirFuerza, revisarContrasena } from "@/lib/password-policy";

describe("política de contraseñas (NIST 800-63B / OWASP ASVS 5)", () => {
  it("exige de 12 a 64 caracteres", () => {
    expect(MIN_CLAVE).toBe(12);
    expect(MAX_CLAVE).toBe(64);
    expect(esContrasenaValida("moto azul 7")).toBe(false); // 11
    expect(esContrasenaValida("moto azul 77")).toBe(true); // 12
    expect(esContrasenaValida("x".repeat(30) + "y".repeat(35))).toBe(false); // 65
  });

  it("no exige mezclar tipos de caracteres", () => {
    expect(esContrasenaValida("llanta nueva grande")).toBe(true);
    expect(esContrasenaValida("frenodelantero")).toBe(true);
  });

  it("cuenta espacios, tildes y emojis como caracteres sin recortarlos", () => {
    expect(esContrasenaValida("            ")).toBe(false);
    expect(esContrasenaValida("  camión rojo ")).toBe(true);
    expect(revisarContrasena("🚗🚗🚗🚗🚗🚗🚗🚗🚗🚗🚗").reglas.longitud).toBe(false); // 11 emojis
  });

  it("rechaza lo común, las series y las repeticiones", () => {
    for (const pw of ["123456789012", "qwertyuiopas", "passwordpassword", "aaaaaaaaaaaa", "abcabcabcabc", "abcdefghijkl", "0987654321098", "contraseña123", "Impacto123456"]) {
      expect(esPrevisible(pw), pw).toBe(true);
      expect(esContrasenaValida(pw), pw).toBe(false);
    }
  });

  it("rechaza el nombre, el correo o el teléfono dentro de la clave", () => {
    const datos = { email: "pedrito@correo.com", name: "Pedro Collazo", phone: "+53 5 4099988" };
    expect(esContrasenaValida("pedrito-motos-26", datos)).toBe(false);
    expect(esContrasenaValida("mi taller collazo", datos)).toBe(false);
    expect(esContrasenaValida("clave54099988x", datos)).toBe(false);
    expect(esContrasenaValida("llanta azul grande", datos)).toBe(true);
  });

  it("rechaza la cadena vacía", () => {
    expect(esContrasenaValida("")).toBe(false);
  });
});

describe("fuerza de la contraseña", () => {
  it("no puntúa el campo vacío", () => {
    expect(medirFuerza("").nivel).toBe("vacia");
  });

  it("lo que no cumple es débil", () => {
    expect(medirFuerza("abc").nivel).toBe("debil");
    expect(medirFuerza("123456789012").nivel).toBe("debil");
  });

  it("válida y corta es media; frase larga o variada es fuerte", () => {
    expect(medirFuerza("frenodelantero").nivel).toBe("media");
    expect(medirFuerza("llanta azul grande").nivel).toBe("fuerte");
    expect(medirFuerza("Freno-Delan7").nivel).toBe("fuerte");
  });
});
