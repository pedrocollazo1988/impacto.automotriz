import { describe, expect, it } from "vitest";
import { abiertoAhora, busquedaMapa, calleDe, direccionParaMapa, leerCoordenadas, ubicacion } from "@/lib/ubicacion";

describe("leerCoordenadas", () => {
  it("lee «latitud, longitud»", () => {
    expect(leerCoordenadas("22.8139, -82.7598")).toEqual({ lat: 22.8139, lon: -82.7598 });
  });
  it("lee enlaces de Google Maps", () => {
    expect(leerCoordenadas("https://www.google.com/maps/place/X/@22.8139,-82.7598,17z/data=!3d22.81395!4d-82.75981")).toEqual({ lat: 22.81395, lon: -82.75981 });
    expect(leerCoordenadas("https://www.google.com/maps/@22.8139,-82.7598,18z")).toEqual({ lat: 22.8139, lon: -82.7598 });
    expect(leerCoordenadas("https://maps.google.com/?q=22.8139,-82.7598")).toEqual({ lat: 22.8139, lon: -82.7598 });
  });
  it("descarta lo que no son coordenadas", () => {
    expect(leerCoordenadas("")).toBeNull();
    expect(leerCoordenadas("Calle 33 No. 4008")).toBeNull();
    expect(leerCoordenadas("95, 10")).toBeNull();
    expect(leerCoordenadas("https://maps.app.goo.gl/abc")).toBeNull();
  });
});

describe("ubicacion", () => {
  const dir = "Calle 33 No. 4008 e/ 40 y 42, Artemisa, Cuba";
  it("sin pin, el mapa busca la dirección escrita", () => {
    const u = ubicacion(dir, "");
    expect(u.coords).toBeNull();
    // El mapa incrustado busca el cruce, que Google sí resuelve en Cuba.
    expect(decodeURIComponent(u.mapaSrc)).toContain("Calle 33 & Calle 40, Artemisa, Cuba");
    expect(u.mapaSrc).toContain("output=embed");
    expect(u.mapaSrc.startsWith("https://www.google.com/maps?")).toBe(true);
    // La ruta y "ver en el mapa" siguen llevando la dirección completa.
    expect(decodeURIComponent(u.comoLlegar)).toContain("Calle 33 No. 4008 entre 40 y 42, Artemisa, Cuba");
  });
  it("con pin, todo apunta al punto exacto", () => {
    const u = ubicacion(dir, "22.8139, -82.7598");
    expect(u.mapaSrc).toContain(encodeURIComponent("22.8139,-82.7598"));
    expect(u.comoLlegar).toContain(encodeURIComponent("22.8139,-82.7598"));
  });
  it("convierte la dirección cubana en un cruce de calles para el mapa", () => {
    expect(busquedaMapa("Calle 33 No. 4008 e/ 40 y 42, Artemisa, Cuba")).toBe("Calle 33 & Calle 40, Artemisa, Cuba");
    expect(busquedaMapa("Calle 33 No. 4008, Artemisa, Cuba")).toBe("Calle 33, Artemisa, Cuba");
  });
  it("prepara la dirección", () => {
    expect(direccionParaMapa("Calle 33 e/ 40 y 42")).toBe("Calle 33 entre 40 y 42");
    expect(calleDe(dir)).toBe("Calle 33 No. 4008 e/ 40 y 42");
  });
});

describe("abiertoAhora (hora de Cuba)", () => {
  it("abre entre semana en horario de tienda", () => {
    // Martes 8 dic 2026, 10:00 en La Habana (UTC−5) = 15:00 UTC.
    expect(abiertoAhora(new Date("2026-12-08T15:00:00Z"))).toBe(true);
    // Mismo día, 17:00 en La Habana.
    expect(abiertoAhora(new Date("2026-12-08T22:00:00Z"))).toBe(false);
    // Domingo.
    expect(abiertoAhora(new Date("2026-12-06T15:00:00Z"))).toBe(false);
  });
});
