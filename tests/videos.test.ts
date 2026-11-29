import { describe, expect, it } from "vitest";
import {
  VIDEO_AVISO_BYTES,
  VIDEO_AVISO_MB,
  duracionLegible,
  esVideo,
  pesoLegible,
  superaPesoMaximo,
  tipoVideoValido,
} from "@/lib/videos";

describe("esVideo", () => {
  it("reconoce mp4 y webm, también con parámetros o ancla", () => {
    for (const u of ["/media/a.mp4", "/media/a.webm", "https://x.com/a.MP4", "/a.mp4?v=2", "/a.webm#t=1"]) {
      expect(esVideo(u)).toBe(true);
    }
  });

  it("no confunde fotos ni modelos con vídeo", () => {
    for (const u of ["/a.jpg", "/a.webp", "/a.glb", "/a.gltf", "/a.png", ""]) expect(esVideo(u)).toBe(false);
  });
});

describe("tipos de vídeo admitidos", () => {
  it("solo mp4 y webm", () => {
    expect(tipoVideoValido("video/mp4")).toBe(true);
    expect(tipoVideoValido("video/webm")).toBe(true);
    expect(tipoVideoValido("video/quicktime")).toBe(false);
    expect(tipoVideoValido("image/jpeg")).toBe(false);
    expect(tipoVideoValido("")).toBe(false);
  });
});

describe("pesoLegible", () => {
  it("elige la unidad y recorta los decimales que no aportan", () => {
    expect(pesoLegible(512)).toBe("512 B");
    expect(pesoLegible(1024)).toBe("1 KB");
    expect(pesoLegible(1536)).toBe("1.5 KB");
    expect(pesoLegible(25 * 1024 * 1024)).toBe("25 MB");
    expect(pesoLegible(2.5 * 1024 * 1024)).toBe("2.5 MB");
    expect(pesoLegible(1.5 * 1024 * 1024 * 1024)).toBe("1.5 GB");
  });

  it("no se rompe con valores absurdos", () => {
    expect(pesoLegible(0)).toBe("0 B");
    expect(pesoLegible(-10)).toBe("0 B");
    expect(pesoLegible(Number.NaN)).toBe("0 B");
  });
});

describe("aviso de peso", () => {
  it("el umbral son 25 MB y es estricto", () => {
    expect(VIDEO_AVISO_MB).toBe(25);
    expect(superaPesoMaximo(VIDEO_AVISO_BYTES)).toBe(false);
    expect(superaPesoMaximo(VIDEO_AVISO_BYTES + 1)).toBe(true);
    expect(superaPesoMaximo(40 * 1024 * 1024)).toBe(true);
  });
});

describe("duracionLegible", () => {
  it("muestra minutos:segundos y añade horas cuando hace falta", () => {
    expect(duracionLegible(0)).toBe("0:00");
    expect(duracionLegible(65)).toBe("1:05");
    expect(duracionLegible(59.6)).toBe("1:00");
    expect(duracionLegible(3600)).toBe("1:00:00");
    expect(duracionLegible(3725)).toBe("1:02:05");
  });

  it("ignora duraciones no finitas", () => {
    expect(duracionLegible(Number.NaN)).toBe("0:00");
    expect(duracionLegible(Number.POSITIVE_INFINITY)).toBe("0:00");
  });
});
