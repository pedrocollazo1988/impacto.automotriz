import { describe, expect, it } from "vitest";
import { jsonLd, metaPagina, migas, recortar, urlAbsoluta } from "@/lib/seo";

describe("metadatos de página", () => {
  it("recorta la descripción sin partir palabras", () => {
    const largo = "Repuestos y accesorios ".repeat(12);
    const r = recortar(largo, 60);
    expect(r.length).toBeLessThanOrEqual(60);
    expect(r.endsWith("…")).toBe(true);
    expect(r).not.toMatch(/\s…$/);
    expect(recortar("  corto   y  limpio ")).toBe("corto y limpio");
  });

  it("cada página lleva su canónica y su imagen para compartir", () => {
    const m = metaPagina({ ruta: "/ofertas", titulo: "Ofertas", descripcion: "Piezas rebajadas." });
    expect(m.alternates?.canonical).toBe("/ofertas");
    expect(m.description).toBe("Piezas rebajadas.");
    const og = m.openGraph as { images: { url: string }[]; url: string };
    expect(og.url).toBe("/ofertas");
    expect(og.images[0].url).toBe("/brand/logo.png");
  });

  it("las migas de pan llevan URL absolutas y posiciones desde 1", () => {
    const b = migas([{ nombre: "Inicio", ruta: "/" }, { nombre: "Catálogo", ruta: "/catalogo" }]);
    expect(b.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    expect(b.itemListElement[1].item).toBe(urlAbsoluta("/catalogo"));
    expect(urlAbsoluta("https://cdn.ejemplo.com/a.webp")).toBe("https://cdn.ejemplo.com/a.webp");
  });

  it("el JSON-LD no puede cerrar la etiqueta script", () => {
    expect(jsonLd({ x: "</script><b>" })).not.toContain("</script>");
  });
});
