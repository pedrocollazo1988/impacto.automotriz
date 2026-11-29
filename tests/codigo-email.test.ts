import { describe, expect, it } from "vitest";
import { codigoEmail } from "@/lib/email-templates";
import { emailT } from "@/lib/email-i18n";

describe("correo con el código de acceso", () => {
  it("lleva el código y los textos en español", () => {
    const html = codigoEmail({ name: "Ana", pin: "123456", lang: "es" });
    expect(html).toContain("123456");
    expect(html).toContain("Caduca en 5 minutos");
    expect(html).toContain("Ana");
  });

  it("lleva el código y los textos en inglés", () => {
    const html = codigoEmail({ name: "Ana", pin: "987654", lang: "en" });
    expect(html).toContain("987654");
    expect(html).toContain("Expires in 5 minutes");
  });

  it("no deja marcadores sin rellenar ni claves del diccionario", () => {
    for (const lang of ["es", "en"] as const) {
      const html = codigoEmail({ name: "Ana", pin: "111111", lang });
      expect(html).not.toMatch(/\{(pin|name)\}/);
      expect(html).not.toContain("codigo.");
    }
  });

  it("el asunto existe en los dos idiomas", () => {
    expect(emailT("es", "codigo.subject")).toBe("Tu código de acceso");
    expect(emailT("en", "codigo.subject")).toBe("Your sign-in code");
  });
});
