import { describe, expect, it } from "vitest";
import { MAX_CLAVE, MIN_CLAVE, esContrasenaValida, esPrevisible, revisarContrasena } from "@/lib/password-policy";

describe("política de contraseñas (simple: mínimo 8 y que no sea fácil)", () => {
  it("exige de 8 a 64 caracteres", () => {
    expect(MIN_CLAVE).toBe(8);
    expect(MAX_CLAVE).toBe(64);
    expect(esContrasenaValida("moto7az")).toBe(false); // 7
    expect(esContrasenaValida("moto7azu")).toBe(true); // 8
    expect(esContrasenaValida("x".repeat(30) + "y".repeat(35))).toBe(false); // 65
  });

  it("no exige mezclar tipos de caracteres", () => {
    expect(esContrasenaValida("frenoazul")).toBe(true);
    expect(esContrasenaValida("llanta nueva")).toBe(true);
  });

  it("cuenta espacios, tildes y emojis como caracteres", () => {
    expect(esContrasenaValida("        ")).toBe(false);
    expect(esContrasenaValida(" camión ")).toBe(true);
    expect(revisarContrasena("🚗🚗🚗🚗🚗🚗🚗").reglas.longitud).toBe(false); // 7 emojis
  });

  it("rechaza las claves fáciles", () => {
    for (const pw of ["12345678", "87654321", "password", "Password1", "qwertyuiop", "aaaaaaaa", "abcabcabc", "abcdefgh", "contraseña", "impacto123"]) {
      expect(esPrevisible(pw), pw).toBe(true);
      expect(esContrasenaValida(pw), pw).toBe(false);
    }
  });

  it("acepta el nombre o el correo dentro de la clave (regla retirada por simple)", () => {
    expect(esContrasenaValida("pedro taller", { name: "Pedro" })).toBe(true);
  });

  it("rechaza la cadena vacía", () => {
    expect(esContrasenaValida("")).toBe(false);
  });
});
