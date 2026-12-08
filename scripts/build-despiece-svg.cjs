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
ORDEN.forEach(([key, titulo, nota], i) => {
  if (!L[key]) return;
  const { cuerpo, globos } = L[key]();
  const svg = hoja(titulo, cuerpo + globos.map((b) => b.svg).join(""), { lamina: i + 1, total: ORDEN.length, piezas: globos.length, nota });
  fs.writeFileSync(path.join(dir, `${key}.svg`), svg);
  pines[key] = globos.map((b) => b.pin);
});
if (process.argv.includes("--pines")) console.log(JSON.stringify(pines, null, 1));
