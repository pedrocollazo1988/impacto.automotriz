// Material propio del triciclo Kvitova hecho con las fotos de la tienda:
// el despiece sobre fotos reales (página /despiece/kvitova-dds-od) y el vídeo de
// presentación (ficha del triciclo y portada). Los ficheros están en public/kvitova.
// El ?v= de las fotos cambia cuando se sustituye el fichero, para que la caché
// del navegador y la de Hostinger no sigan sirviendo la versión anterior.

/** Vídeo de presentación: 18 s, 1280×720, H.264 sin sonido (1,3 MB). */
export const VIDEO_KVITOVA = {
  src: "/kvitova/presentacion.mp4",
  poster: "/kvitova/presentacion-poster.webp",
  duracion: 18.6,
};

/**
 * Giro 360° de estudio para el banner de la portada: el triciclo da una vuelta
 * completa sobre una plataforma, en bucle y sin sonido. La media vuelta del
 * frente a la trasera es un clip de IA (MiniMax H3) hecho con las fotos reales;
 * el otro costado es ese mismo clip espejado (el triciclo es simétrico), con los
 * rótulos KVITOVA vueltos a poner al derecho. Va en WebM (VP9) y MP4 (H.264).
 */
export const GIRO_KVITOVA = {
  webm: "/kvitova/giro-360.webm?v=4",
  mp4: "/kvitova/giro-360.mp4?v=4",
  poster: "/kvitova/giro-360-poster.webp?v=4",
};

/** Slug del vehículo del despiece al que pertenecen las fotos. */
export const VEHICULO_KVITOVA = "kvitova-dds-od";

/** ¿Es el triciclo eléctrico Kvitova (no una pieza suya)? */
export function esTricicloKvitova(p: { name: string; brand?: { name: string } | null; category?: { slug: string } | null }) {
  return /kvitova/i.test(`${p.brand?.name ?? ""} ${p.name}`)
    && (p.category?.slug === "triciclos-electricos" || /triciclo/i.test(p.name));
}

export type PuntoFoto = {
  /** Posición del punto sobre la foto, en % del ancho y del alto. */
  x: number;
  y: number;
  nombre: { es: string; en: string };
  nota: { es: string; en: string };
  /** Referencia del repuesto en el catálogo, si se vende suelto. */
  sku?: string;
};

export type FotoDespiece = {
  id: string;
  src: string;
  ancho: number;
  alto: number;
  titulo: { es: string; en: string };
  puntos: PuntoFoto[];
  /**
   * Ventana de la foto que se muestra, en % [x0, y0, x1, y1], para no enseñar
   * el blanco sobrante alrededor del vehículo. Los puntos siguen en % de la
   * foto entera.
   */
  encuadre?: [number, number, number, number];
};

const n = (es: string, en: string) => ({ es, en });

export const FOTOS_DESPIECE: Record<string, FotoDespiece[]> = {
  [VEHICULO_KVITOVA]: [
    {
      id: "lateral", src: "/kvitova/despiece-lateral.webp?v=blanco", ancho: 1020, alto: 765, encuadre: [0, 24, 100, 95],
      titulo: n("Lateral", "Side"),
      puntos: [
        { x: 25, y: 57, sku: "KVI-CAR-01", nombre: n("Tolva de carga", "Cargo box"), nota: n("Caja de acero con barandas laterales y lonas.", "Steel box with side rails and covers.") },
        { x: 26, y: 81, sku: "KVI-RUE-01", nombre: n("Neumático trasero 12\"", "12\" rear tyre"), nota: n("Dos ruedas traseras de carga.", "Two load-bearing rear wheels.") },
        { x: 32, y: 79, sku: "KVI-RUE-03", nombre: n("Rin de acero 12\"", "12\" steel rim"), nota: n("Aro metálico pintado en plata.", "Silver-painted steel rim.") },
        { x: 40, y: 73, sku: "KVI-MOT-02", nombre: n("Eje trasero y diferencial", "Rear axle and differential"), nota: n("Va bajo la tolva, entre las ruedas traseras.", "Sits under the box, between the rear wheels.") },
        { x: 36, y: 68.5, sku: "KVI-SUS-02", nombre: n("Ballestas traseras", "Rear leaf springs"), nota: n("Soportan la carga sobre el eje.", "Carry the load over the axle.") },
        { x: 65, y: 52, sku: "KVI-CAR-02", nombre: n("Asiento del conductor", "Driver seat"), nota: n("Acolchado, con reposabrazos.", "Padded, with armrests.") },
        { x: 84, y: 43, sku: "KVI-MAN-01", nombre: n("Puño acelerador", "Throttle grip"), nota: n("Con selector de marcha y reversa.", "With speed selector and reverse.") },
        { x: 90, y: 45, sku: "KVI-MAN-02", nombre: n("Display digital", "Digital display"), nota: n("Velocímetro, batería y odómetro.", "Speed, battery and odometer.") },
        { x: 91.5, y: 60, sku: "KVI-SUS-01", nombre: n("Horquilla delantera", "Front fork"), nota: n("Barras telescópicas con muelle.", "Telescopic legs with springs.") },
        { x: 95, y: 73, sku: "KVI-RUE-01", nombre: n("Neumático delantero", "Front tyre"), nota: n("Misma medida que los traseros.", "Same size as the rear ones.") },
      ],
    },
    {
      id: "frente", src: "/kvitova/despiece-frente.webp?v=blanco", ancho: 765, alto: 1020, encuadre: [4, 0, 91, 100],
      titulo: n("Frente", "Front"),
      puntos: [
        { x: 50, y: 42, nombre: n("Faro delantero LED", "LED headlight"), nota: n("Faro redondo con cromado.", "Round chrome headlight.") },
        { x: 35, y: 42, nombre: n("Intermitentes", "Turn signals"), nota: n("Ámbar, a cada lado del faro.", "Amber, either side of the headlight.") },
        { x: 43, y: 59, sku: "KVI-SUS-01", nombre: n("Horquilla telescópica", "Telescopic fork"), nota: n("Dos amortiguadores con muelle.", "Two spring shock absorbers.") },
        { x: 51, y: 88, sku: "KVI-RUE-01", nombre: n("Neumático delantero", "Front tyre"), nota: n("Dibujo de tacos para tracción.", "Block tread for grip.") },
        { x: 28, y: 22, sku: "KVI-MAN-01", nombre: n("Puño acelerador", "Throttle grip"), nota: n("Lado derecho del manillar.", "Right side of the handlebar.") },
        { x: 50, y: 32, sku: "KVI-MAN-02", nombre: n("Display y switch", "Display and key switch"), nota: n("Sobre el manillar, a la vista.", "On the handlebar, in view.") },
        { x: 21, y: 48, nombre: n("Defensas laterales", "Side guards"), nota: n("Tubo negro que protege el carenado.", "Black tube protecting the fairing.") },
        { x: 15, y: 6, nombre: n("Retrovisores", "Mirrors"), nota: n("Par de espejos regulables.", "Pair of adjustable mirrors.") },
      ],
    },
    {
      id: "cabina", src: "/kvitova/despiece-cabina.webp?v=blanco", ancho: 1020, alto: 765, encuadre: [0, 5, 96, 100],
      titulo: n("Cabina", "Cab"),
      puntos: [
        { x: 46, y: 47, sku: "KVI-CAR-02", nombre: n("Asiento acolchado", "Padded seat"), nota: n("Para conductor y acompañante.", "For driver and passenger.") },
        { x: 59, y: 47, nombre: n("Reposabrazos", "Armrests"), nota: n("A ambos lados del asiento.", "Either side of the seat.") },
        { x: 17, y: 31, sku: "KVI-MAN-01", nombre: n("Manillar y mandos", "Handlebar and controls"), nota: n("Puño, frenos y luces.", "Grip, brakes and lights.") },
        { x: 43, y: 74, nombre: n("Piso de cabina", "Cab floor"), nota: n("Plataforma con alfombra de goma.", "Platform with rubber mat.") },
        { x: 73, y: 58, sku: "KVI-RUE-01", nombre: n("Rueda trasera", "Rear wheel"), nota: n("Neumático 12\" con rin de acero.", "12\" tyre on steel rim.") },
        { x: 79, y: 27, sku: "KVI-CAR-01", nombre: n("Barandas de la tolva", "Cargo box rails"), nota: n("Paneles laterales con lona.", "Side panels with covers.") },
      ],
    },
    {
      id: "trasera", src: "/kvitova/despiece-trasera.webp?v=blanco", ancho: 765, alto: 1020, encuadre: [0, 24, 100, 88],
      titulo: n("Trasera", "Rear"),
      puntos: [
        { x: 54, y: 67, sku: "KVI-CAR-01", nombre: n("Compuerta trasera", "Tailgate"), nota: n("Abre hacia abajo para cargar.", "Drops down for loading.") },
        { x: 34, y: 63, nombre: n("Cierres de compuerta", "Tailgate latches"), nota: n("Pestillos de palanca a cada lado.", "Lever latches on each side.") },
        { x: 25, y: 77, nombre: n("Piloto trasero", "Tail light"), nota: n("Freno, posición e intermitente.", "Brake, position and indicator.") },
        { x: 14, y: 46, nombre: n("Baranda lateral", "Side rail"), nota: n("Desmontable, con lona protectora.", "Removable, with protective cover.") },
      ],
    },
    {
      id: "tolva", src: "/kvitova/despiece-tolva.webp?v=blanco", ancho: 765, alto: 1020, encuadre: [0, 8, 100, 90],
      titulo: n("Tolva", "Cargo box"),
      puntos: [
        { x: 50, y: 50, sku: "KVI-CAR-01", nombre: n("Piso de chapa estriada", "Checker-plate floor"), nota: n("Antideslizante y fácil de limpiar.", "Non-slip and easy to clean.") },
        { x: 14, y: 52, sku: "KVI-CAR-02", nombre: n("Asideros plegables", "Folding grab rails"), nota: n("Tubos negros en las barandas.", "Black tubes on the rails.") },
        { x: 8.5, y: 69, nombre: n("Pasadores de baranda", "Rail pins"), nota: n("Fijan las barandas a la tolva.", "Hold the rails to the box.") },
        { x: 51, y: 24, nombre: n("Protector de cabina", "Cab guard"), nota: n("Separa la carga del conductor.", "Keeps the load off the driver.") },
        { x: 52, y: 77, nombre: n("Compuerta trasera", "Tailgate"), nota: n("Con el logo Kvitova.", "With the Kvitova logo.") },
      ],
    },
  ],
};

/**
 * Vista separada (explosionada) de la foto lateral: la foto se parte en tres
 * módulos que se apartan entre sí. Cortes en % del ancho de la foto.
 */
export const MODULOS_LATERAL = [
  { desde: 0, hasta: 59, nombre: n("Tolva y eje trasero", "Cargo box and rear axle") },
  { desde: 59, hasta: 78, nombre: n("Cabina y asiento", "Cab and seat") },
  { desde: 78, hasta: 100, nombre: n("Dirección y rueda delantera", "Steering and front wheel") },
];
