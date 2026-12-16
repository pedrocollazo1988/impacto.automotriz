import { describe, expect, it } from "vitest";
import cargadorImagen from "@/lib/cargador-imagen";
import { ANCHOS_DISPOSITIVO } from "@/lib/anchos-imagen";
import { anchoParaZoom } from "@/lib/lupa";

describe("cargador de imágenes con URLs cortas", () => {
  it("acorta las rutas propias", () => {
    expect(cargadorImagen({ src: "/products/brake-pad.webp", width: 320 })).toBe("/img/320/75/products/brake-pad.webp");
    expect(cargadorImagen({ src: "/media/abc_1.jpg", width: 640, quality: 92 })).toBe("/img/640/92/media/abc_1.jpg");
  });
  it("deja la URL larga para fotos externas o nombres raros", () => {
    expect(cargadorImagen({ src: "https://x.public.blob.vercel-storage.com/a.jpg", width: 320 }))
      .toBe("/_next/image?url=https%3A%2F%2Fx.public.blob.vercel-storage.com%2Fa.jpg&w=320&q=75");
    expect(cargadorImagen({ src: "/media/foto con espacio.jpg", width: 320 })).toMatch(/^\/_next\/image\?url=/);
    expect(cargadorImagen({ src: "//evil.com/a.jpg", width: 320 })).toMatch(/^\/_next\/image\?url=/);
    expect(cargadorImagen({ src: "/a/../b.jpg", width: 320 })).toMatch(/^\/_next\/image\?url=/);
  });
  it("la lupa pide anchuras que el optimizador acepta", () => {
    for (const px of [100, 500, 900, 1500, 5000]) expect(ANCHOS_DISPOSITIVO).toContain(anchoParaZoom(px, 1, 1));
  });
});
