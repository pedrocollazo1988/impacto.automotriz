import type { NextConfig } from "next";
import { ANCHOS_DISPOSITIVO, ANCHOS_IMAGEN } from "./src/lib/anchos-imagen";
const config: NextConfig = {
  poweredByHeader: false,
  images: {
    // Solo los orígenes donde de verdad viven las fotos. Con "**" cualquiera
    // podía usar /_next/image?url=... como proxy para descargar de dominios
    // ajenos con la IP y el ancho de banda del proyecto.
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "impacto-automotriz.vercel.app" },
      { protocol: "https", hostname: "impactoautomotriz.com" },
      { protocol: "https", hostname: "www.impactoautomotriz.com" },
    ],
    // AVIF pesa ~22 % menos que WebP en estas fotos; el navegador elige por
    // Accept y los navegadores viejos siguen recibiendo WebP.
    formats: ["image/avif", "image/webp"],
    // Sin esto Next cachea 60 s y el navegador revalida en cada visita: las
    // fotos se vuelven a descargar enteras. Son assets que no cambian de
    // contenido (si cambia el producto, cambia el nombre del archivo).
    minimumCacheTTL: 2678400,
    // Ver src/lib/anchos-imagen.ts: la lupa de la ficha usa la misma lista.
    deviceSizes: ANCHOS_DISPOSITIVO,
    imageSizes: ANCHOS_IMAGEN,
  },
  // URLs cortas de imagen (ver src/lib/cargador-imagen.ts): /img/<ancho>/<calidad>/<ruta>
  // es el mismo optimizador de Next con menos bytes en cada srcset.
  // Hostinger (CDN + Passenger) devuelve 404 a algunos navegadores cuando la
  // ruta del chunk lleva corchetes (app/(store)/producto/%5Bslug%5D/page-….js)
  // y la página cae en «Algo no salió bien». En el navegador los chunks de las
  // rutas dinámicas se llaman sin corchetes; el resto queda igual.
  webpack(cfg, { isServer, dev }) {
    if (!isServer && !dev) {
      const original = cfg.output.filename;
      cfg.output.filename = (datos: { chunk?: { name?: string | null } }) => {
        const nombre = datos.chunk?.name ?? "";
        if (/[[\]]/.test(nombre)) {
          return `static/chunks/${nombre.replace(/[[\]]/g, "_")}-[contenthash].js`;
        }
        return typeof original === "function" ? original(datos) : original;
      };
    }
    return cfg;
  },
  async rewrites() {
    return [{ source: "/img/:w/:q/:path*", destination: "/_next/image?url=/:path*&w=:w&q=:q" }];
  },
  async headers() {
    // CSP: Next inyecta scripts inline con nonce en el HTML, pero el nonce cambia
    // en cada petición y el HTML es estático, así que se permite 'unsafe-inline'
    // solo para scripts. Lo que de verdad corta un XSS aquí es no poder cargar
    // scripts de terceros ni enviar datos a dominios ajenos (connect/img/form).
    const csp = [
      "default-src 'self'",
      // 'wasm-unsafe-eval' lo exige el visor 3D de Google: compila WebAssembly
      // para decodificar el glTF. No abre eval() de JavaScript, solo WASM.
      // googletagmanager sirve el script de GA4; challenges.cloudflare.com, Turnstile.
      "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      // El visor 3D lee las texturas incrustadas en el GLB como blob: y data:,
      // y descomprime Draco/KTX2 en workers blob:. Sin esto el modelo sale sin
      // texturas (o no sale).
      "connect-src 'self' https: blob: data:",
      "worker-src 'self' blob:",
      "form-action 'self'",
      // Turnstile pinta el desafío en un iframe de Cloudflare; el mapa de la
      // tienda es un iframe de Google Maps (sin él, el recuadro sale vacío).
      `frame-src 'self' https://challenges.cloudflare.com https://maps.google.com https://www.google.com${process.env.VERCEL_ENV === "production" ? "" : " https://vercel.live"}`,
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "upgrade-insecure-requests",
      // Vercel inyecta su barra de feedback solo en las previsualizaciones; en
      // produccion no se sirve, asi que el dominio real mantiene la CSP cerrada.
      ...(process.env.VERCEL_ENV === "production" ? [] : ["script-src-elem 'self' 'unsafe-inline' https://vercel.live https://challenges.cloudflare.com https://www.googletagmanager.com"]),
    ].join("; ");
    return [{ source: "/:path*", headers: [
      // HSTS: el navegador recuerda ir siempre por https (dos años), sin pasar
      // nunca por http donde alguien en la red podría leer o cambiar la página.
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Content-Security-Policy", value: csp },
      // La tienda no usa cámara, micrófono ni geolocalización: negarlos evita
      // que un script inyectado o un iframe los solicite.
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      { key: "X-DNS-Prefetch-Control", value: "on" },
      // Vista previa (SITE_PREVIEW=1): fuera de los buscadores aunque enlacen la URL.
      ...(process.env.SITE_PREVIEW === "1" ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
    ] }];
  },
};
export default config;
