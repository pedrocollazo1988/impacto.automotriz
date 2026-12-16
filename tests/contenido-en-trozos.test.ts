import { describe, expect, it } from "vitest";
import { enContenido } from "@/lib/contenido-en";

describe("enContenido con textos guardados desde el panel", () => {
  it("traduce el titular línea a línea", () => {
    expect(enContenido("Las partes, piezas y accesorios correctas\npara tu vehículo, en un solo lugar", "en"))
      .toBe("The right parts, components and accessories\nfor your vehicle, all in one place");
  });
  it("ignora espacios dobles", () => {
    expect(enContenido("En 2  provincias por el momento, trabajamos para seguir creciendo juntos", "en"))
      .toBe("In 2 provinces for now, and we're working to keep growing together");
  });
  it("conserva los asteriscos de la palabra resaltada", () => {
    expect(enContenido("Las partes, piezas y accesorios correctas *para tu vehículo, en un solo lugar*", "en"))
      .toBe("The right parts, components and accessories *for your vehicle, all in one place*");
  });
  it("deja intacto lo que no conoce y el español", () => {
    expect(enContenido("Texto nuevo del panel", "en")).toBe("Texto nuevo del panel");
    expect(enContenido("Entrega en Artemisa y La Habana", "es")).toBe("Entrega en Artemisa y La Habana");
  });
});
