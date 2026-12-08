// Ubicación de la tienda física: un solo sitio que decide qué dirección y qué
// punto del mapa se enseñan, para que el mapa de contacto, el pie, la recogida
// en tienda y los datos para buscadores no se contradigan.
//
// La dirección y el pin se editan en el panel (sección "Contacto · mapa"). El
// pin acepta "latitud, longitud" o un enlace de Google Maps que los lleve; si no
// hay pin, el mapa busca la dirección escrita, que es mejor que un punto
// inventado en el centro del pueblo.
//
// Módulo puro: lo usan páginas de servidor y componentes cliente.

export type Coordenadas = { lat: number; lon: number };

export type Ubicacion = {
  direccion: string;
  coords: Coordenadas | null;
  /** URL del mapa incrustado (Google Maps, sin clave de API). */
  mapaSrc: string;
  /** Enlace a la ruta hasta la tienda en Google Maps (abre la app en el móvil). */
  comoLlegar: string;
  /** Enlace al mapa con la tienda marcada, sin ruta. */
  verMapa: string;
};

const valida = (lat: number, lon: number) =>
  Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);

/** Saca latitud y longitud de "22.81, -82.76" o de un enlace de Google Maps
 *  (`@22.81,-82.76,17z`, `q=22.81,-82.76`, `!3d22.81!4d-82.76`). */
export function leerCoordenadas(texto: string | null | undefined): Coordenadas | null {
  const s = (texto ?? "").trim();
  if (!s) return null;
  const num = "(-?\\d{1,3}(?:\\.\\d+)?)";
  const patrones = [
    new RegExp(`!3d${num}!4d${num}`),
    new RegExp(`@${num},\\s*${num}`),
    new RegExp(`[?&](?:q|query|ll|destination|center)=${num}(?:,|%2C)\\s*${num}`, "i"),
    new RegExp(`^${num}\\s*[,;\\s]\\s*${num}$`),
  ];
  for (const p of patrones) {
    const m = s.match(p);
    if (m) {
      const lat = Number(m[1]);
      const lon = Number(m[2]);
      if (valida(lat, lon)) return { lat, lon };
    }
  }
  return null;
}

/** La dirección tal como la entiende un buscador de mapas: "e/" es la forma
 *  cubana de "entre" y confunde a Google. */
export function direccionParaMapa(direccion: string): string {
  return direccion.replace(/\be\/\s*/gi, "entre ").replace(/\s+/g, " ").trim();
}

/**
 * Lo que se le pide al mapa incrustado cuando no hay pin. Google no conoce los
 * números de casa de Cuba ni entiende "entre 40 y 42": con la dirección
 * completa el mapa enseñaba «No se ha podido cargar la información del sitio».
 * Lo que sí resuelve es el cruce de calles ("Calle 33 & Calle 40, Artemisa"),
 * que deja el punto a media cuadra de la tienda.
 */
export function busquedaMapa(direccion: string): string {
  const limpia = direccionParaMapa(direccion);
  const m = limpia.match(/^(?:calle\s+)?([\w\s.áéíóúñ]+?)\s+(?:no\.?|n[º°]|#)\s*[\w-]+\s+entre\s+(?:calle\s+)?([\w.áéíóúñ]+)\s+y\s+[^,]+,\s*(.+)$/i);
  if (m) return `Calle ${m[1].trim()} & Calle ${m[2].trim()}, ${m[3].trim()}`;
  // Sin número ni "entre": se quita solo el número de casa.
  return limpia.replace(/\s+(?:no\.?|n[º°]|#)\s*[\w-]+/i, "");
}

export function ubicacion(direccion: string, pin?: string | null, lang: "es" | "en" = "es"): Ubicacion {
  const coords = leerCoordenadas(pin);
  const destino = coords ? `${coords.lat},${coords.lon}` : direccionParaMapa(direccion);
  const q = encodeURIComponent(destino);
  const qMapa = coords ? q : encodeURIComponent(busquedaMapa(direccion));
  return {
    direccion,
    coords,
    // www.google.com directamente: maps.google.com redirige y algunos
    // navegadores cortan el salto dentro de un iframe.
    mapaSrc: `https://www.google.com/maps?q=${qMapa}&z=${coords ? 17 : 16}&hl=${lang}&output=embed`,
    comoLlegar: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
    verMapa: `https://www.google.com/maps/search/?api=1&query=${q}`,
  };
}

/** "Calle 33 No. 4008 e/ 40 y 42, Artemisa, Cuba" → "Calle 33 No. 4008 e/ 40 y 42",
 *  para el `streetAddress` de schema.org, que no debe repetir ciudad ni país. */
export function calleDe(direccion: string): string {
  return direccion.replace(/,\s*Artemisa\b.*$/i, "").replace(/\.\s*Código postal.*$/i, "").trim();
}

/** Horario de la tienda: lunes a viernes, 8:30 a 16:30, hora de Cuba. */
export const HORARIO_TIENDA = { dias: [1, 2, 3, 4, 5], abre: 8 * 60 + 30, cierra: 16 * 60 + 30 } as const;

/** ¿Está abierta la tienda en este instante? Se calcula en hora de La Habana,
 *  no en la del servidor (Vercel corre en UTC). */
export function abiertoAhora(ahora: Date = new Date()): boolean {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Havana", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(ahora);
  const v = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(v("weekday"));
  const min = Number(v("hour")) * 60 + Number(v("minute"));
  return (HORARIO_TIENDA.dias as readonly number[]).includes(dia) && min >= HORARIO_TIENDA.abre && min < HORARIO_TIENDA.cierra;
}
