// Anchuras que sirve el optimizador de imágenes de Next (next.config.ts) y que
// pide la lupa de la ficha. Tienen que ser las mismas: Next rechaza con 400
// cualquier `w=` que no esté en la lista.
//
// Cada anchura es además una entrada en el srcset de CADA foto del HTML: con
// 19 anchuras el srcset de la portada sumaba ~93 KB. Con 12 queda un escalón
// cada ~100-200 px en la zona móvil (320/420/640) y 3840 solo para la lupa.
export const ANCHOS_DISPOSITIVO = [320, 420, 640, 828, 1080, 1440, 1920, 3840];
export const ANCHOS_IMAGEN = [48, 96, 160, 256];
