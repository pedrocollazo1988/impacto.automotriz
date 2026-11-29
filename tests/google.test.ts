import { describe, expect, it } from "vitest";
import { decidirVinculo, destinoSeguro } from "@/lib/google";

describe("decidirVinculo", () => {
  it("actualiza la cuenta que ya tiene ese Google", () => {
    expect(decidirVinculo("sub-1", { id: "c1", googleId: "sub-1" }, null)).toEqual({ accion: "actualizar", id: "c1" });
  });

  it("crea una cuenta nueva si no hay ni Google ni correo", () => {
    expect(decidirVinculo("sub-1", null, null)).toEqual({ accion: "crear" });
  });

  it("vincula al correo existente que aún no tiene Google", () => {
    expect(decidirVinculo("sub-1", null, { id: "c2", googleId: null })).toEqual({ accion: "actualizar", id: "c2" });
  });

  it("vuelve a entrar si el correo ya está atado al mismo Google", () => {
    expect(decidirVinculo("sub-1", null, { id: "c2", googleId: "sub-1" })).toEqual({ accion: "actualizar", id: "c2" });
  });

  it("rechaza vincular un correo que pertenece a otro Google", () => {
    expect(decidirVinculo("sub-1", null, { id: "c2", googleId: "sub-otro" })).toEqual({ accion: "rechazar" });
  });
});

describe("destinoSeguro", () => {
  it("acepta rutas internas", () => {
    expect(destinoSeguro("/checkout")).toBe("/checkout");
    expect(destinoSeguro("/cuenta?next=/checkout")).toBe("/cuenta?next=/checkout");
  });

  it("descarta destinos externos o vacíos", () => {
    expect(destinoSeguro("https://malo.example")).toBeNull();
    expect(destinoSeguro("//malo.example")).toBeNull();
    expect(destinoSeguro("/\\malo.example")).toBeNull();
    expect(destinoSeguro("checkout")).toBeNull();
    expect(destinoSeguro(null)).toBeNull();
    expect(destinoSeguro("")).toBeNull();
  });
});
