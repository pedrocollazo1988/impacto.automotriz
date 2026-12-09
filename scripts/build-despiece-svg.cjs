// Genera las láminas de despiece del Kvitova DDS-OD en public/despiece/*.svg.
// Estilo de catálogo de repuestos de fabricante: dibujo de línea en isométrica,
// vistas explosionadas con líneas de eje, globos numerados y cajetín.
// Cada pieza vendible es un <g id="parte-NN">.
//
//   node scripts/build-despiece-svg.cjs            escribe los SVG
//   node scripts/build-despiece-svg.cjs --pines    además lista las coordenadas
//                                                   de cada globo para despiece-seed.ts
const fs = require("node:fs");
const path = require("node:path");
const { hoja } = require("./despiece/geo.cjs");
const L = require("./despiece/laminas.cjs");
const { general } = require("./despiece/general.cjs");
// Orden de los globos de la vista general: el mismo que PARTS en src/lib/despiece-seed.ts.
const SKUS_GENERAL = [
  "KVI-MOT-01", "KVI-MOT-02", "KVI-MOT-03",
  "KVI-ELE-01", "KVI-ELE-02", "KVI-ELE-03", "KVI-ELE-04", "KVI-ELE-05",
  "KVI-RUE-01", "KVI-RUE-02", "KVI-RUE-03",
  "KVI-SUS-01", "KVI-SUS-02", "KVI-SUS-03",
  "KVI-FRE-01", "KVI-FRE-02", "KVI-FRE-03",
  "KVI-CAR-01", "KVI-CAR-02", "KVI-CAR-03",
  "KVI-MAN-01", "KVI-MAN-02", "KVI-MAN-03",
];

const ORDEN = [
  ["propulsion", "PROPULSIÓN", "Motor acoplado al eje trasero con reductora"],
  ["electronica", "SISTEMA ELÉCTRICO", "Extensor de rango solo en versión híbrida"],
  ["ruedas", "RUEDAS", "Medida 12\" · cubierta 3.75-12 / 4.50-12"],
  ["suspension", "SUSPENSIÓN", "Ballestas para 500–800 kg de carga"],
  ["frenos", "FRENOS", "Tambor trasero · corte de motor al frenar"],
  ["carroceria", "CHASIS Y CARROCERÍA", "Tolva 1600 × 1100 mm con volteo manual"],
  ["mandos", "MANDOS Y CONTROL", "Arnés compatible con controlador 72V24Q60A"],
];

const dir = path.join(__dirname, "..", "public", "despiece");
const pines = {};
const detalle = {};
let desfase = 0;
ORDEN.forEach(([key, titulo, nota], i) => {
  if (!L[key]) return;
  const { cuerpo, globos } = L[key]();
  const svg = hoja(titulo, cuerpo + globos.map((b) => b.svg).join(""), { lamina: i + 1, total: ORDEN.length, piezas: globos.length, nota });
  fs.writeFileSync(path.join(dir, `${key}.svg`), svg);
  pines[key] = globos.map(({ pin: { number, x, y } }) => ({ number, x, y }));
  // Recorte de cada pieza en su lámina: es la imagen limpia que se usa cuando
  // la pieza aún no tiene foto.
  for (const { pin } of globos) detalle[desfase + pin.number] = { image: `/despiece/${key}.svg`, ax: pin.ax, ay: pin.ay };
  desfase += globos.length;
});
{
  const { cuerpo, globos } = general();
  fs.writeFileSync(path.join(dir, "general.svg"), hoja("VISTA GENERAL", cuerpo + globos.map((b) => b.svg).join(""), { lamina: 0, total: ORDEN.length, piezas: globos.length, nota: "Vehículo completo con los grupos separados" }));
  pines.general = globos.map((b) => b.pin).sort((a, b) => a.number - b.number);
  // El visor general localiza cada pieza por su SKU; el número es el del globo.
  const porSku = Object.fromEntries(pines.general.map((p) => [SKUS_GENERAL[p.number - 1], { number: p.number, x: p.x, y: p.y, ax: p.ax, ay: p.ay, detalle: detalle[p.number] }]));
  const ts = `// Generado por scripts/build-despiece-svg.cjs: no editar a mano.\n` +
    `// Globos de la vista general (public/despiece/general.svg), en % de la lámina.\n` +
    `export const VISTA_GENERAL: Record<string, { image: string; pins: Record<string, { number: number; x: number; y: number; ax: number; ay: number; detalle: { image: string; ax: number; ay: number } }> }> = ${JSON.stringify({ "kvitova-dds-od": { image: "/despiece/general.svg", pins: porSku } }, null, 2)};\n`;
  fs.writeFileSync(path.join(__dirname, "..", "src", "lib", "despiece-general.ts"), ts);
}
if (process.argv.includes("--pines")) console.log(JSON.stringify(pines, null, 1));
