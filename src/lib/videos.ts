// Módulo puro compartido por la ficha y el panel: clasificar un medio y traducir
// bytes/segundos a algo legible. Sin DOM ni node:fs, para poder probarlo.

const VIDEO = /\.(mp4|webm)(\?|#|$)/i;

// El tipo se deduce de la URL, no de un campo aparte: las URLs vienen del panel y
// de la importación del catálogo, y así nunca se contradicen.
export const esVideo = (url: string) => VIDEO.test(url);

export const TIPOS_VIDEO = ["video/mp4", "video/webm"] as const;

export function tipoVideoValido(tipo: string): boolean {
  return (TIPOS_VIDEO as readonly string[]).includes(tipo);
}

// 25 MB es el umbral a partir del cual un vídeo de ficha empieza a notarse en
// conexiones móviles. Por encima se avisa, no se bloquea: el panel admite más.
export const VIDEO_AVISO_MB = 25;
export const VIDEO_AVISO_BYTES = VIDEO_AVISO_MB * 1024 * 1024;

export const superaPesoMaximo = (bytes: number) => bytes > VIDEO_AVISO_BYTES;

const UNIDADES = ["B", "KB", "MB", "GB"] as const;

export function pesoLegible(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  let valor = bytes;
  let u = 0;
  while (valor >= 1024 && u < UNIDADES.length - 1) {
    valor /= 1024;
    u++;
  }
  // Un decimal basta para decidir si pesa demasiado; con tres cifras enteras se lee mejor sin él.
  const decimales = u === 0 || valor >= 100 ? 0 : 1;
  const texto = valor.toFixed(decimales).replace(/\.0$/, "");
  return `${texto} ${UNIDADES[u]}`;
}

export function duracionLegible(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos <= 0) return "0:00";
  const total = Math.round(segundos);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
