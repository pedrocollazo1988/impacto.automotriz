// Cargador de next/image con URLs cortas (lo usa components/Foto.tsx). Cada foto de la portada lleva un
// srcset con una URL por anchura, y «/_next/image?url=%2Fproducts%2Fx.webp&w=320&q=75»
// repetido ~10 veces por foto sumaba decenas de KB de HTML. Para las fotos
// propias de la tienda se usa «/img/320/75/products/x.webp», que next.config.ts
// reescribe a /_next/image: el optimizador, los formatos (AVIF/WebP) y la caché
// son los mismos. Las fotos externas o con caracteres raros en el nombre van
// por la URL de siempre.
//
// Va como prop `loader` (en Foto.tsx) y no como `images.loader` global: con un
// cargador global Next apaga /_next/image y las URLs dejan de servirse.
const RUTA_SEGURA = /^\/(?!\/)[A-Za-z0-9._\/-]+$/;

export default function cargadorImagen({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  const q = quality ?? 75;
  if (RUTA_SEGURA.test(src) && !src.includes("..")) return `/img/${width}/${q}${src}`;
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${q}`;
}
