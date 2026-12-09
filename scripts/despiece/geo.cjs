// Primitivas de dibujo técnico para las láminas de despiece.
// Todo se modela en 3D muy simple (cajas, cilindros, láminas) y se proyecta en
// isométrica, así las vistas explosionadas son coherentes: las caras ocultas se
// tapan solas y las líneas de eje pasan de verdad por el centro de cada pieza.
const INK = "#1b2230";
const SHADE = "#eef0f4"; // cara lateral
const SHADE2 = "#dfe3ea"; // cara en sombra
const THIN = 1.1, LINE = 1.8;

const C = Math.cos(Math.PI / 6), S = 0.5;
let O = [600, 400];
let K = 1;
const setOrigin = (x, y) => { O = [x, y]; };
const setScale = (k) => { K = k; };
const origen = () => O;
const escala = () => K;
const pr = (p) => [O[0] + K * (p[0] - p[1]) * C, O[1] + K * ((p[0] + p[1]) * S - p[2])];
const f = (n) => Math.round(n * 10) / 10;
const pts = (arr) => arr.map((p) => `${f(p[0])},${f(p[1])}`).join(" ");
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const VIEW = [1, 1, 1];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const BASIS = { x: [[0, 1, 0], [0, 0, 1]], y: [[1, 0, 0], [0, 0, 1]], z: [[1, 0, 0], [0, 1, 0]] };

// Polígono 2D
const poly = (p2, { fill = "#fff", stroke = INK, w = LINE, extra = "" } = {}) =>
  `<polygon points="${pts(p2)}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" ${extra}/>`;
const line2 = (a, b, { w = THIN, dash = "", stroke = INK, cap = "round" } = {}) =>
  `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="${cap}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
const line3 = (a, b, o) => line2(pr(a), pr(b), o);
const path3 = (arr, { w = THIN, stroke = INK, fill = "none", close = false } = {}) =>
  `<path d="M${arr.map((p) => { const q = pr(p); return `${f(q[0])} ${f(q[1])}`; }).join(" L")}${close ? "Z" : ""}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
// Línea de eje (trazo y punto), la que une las piezas de una vista explosionada.
const eje = (a, b) => line3(a, b, { w: 0.9, dash: "16 4 3 4", stroke: "#5b6475", cap: "butt" });

// Círculo en 3D perpendicular a un eje
const ring = (c, axis, r, n = 72) => {
  const [u, v] = BASIS[axis];
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    out.push(add(c, add(mul(u, r * Math.cos(t)), mul(v, r * Math.sin(t)))));
  }
  return out;
};
const ellipse = (c, axis, r, o = {}) => poly(ring(c, axis, r).map(pr), o);

const hull = (P) => {
  const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
};

// Cilindro: c es el centro de la cara trasera; crece len a lo largo de axis.
// Devuelve el svg y el centro de la cara visible.
const cyl = (c, axis, len, r, { fill = "#fff", face = "#fff", w = LINE } = {}) => {
  const a = AX[axis];
  const near = add(c, mul(a, len));
  const body = hull(ring(c, axis, r).concat(ring(near, axis, r)).map(pr));
  return poly(body, { fill, w }) + ellipse(near, axis, r, { fill: face, w });
};
// Tubo (cilindro hueco) visto por su cara cercana
const tube = (c, axis, len, r, ri, o = {}) => {
  const near = add(c, mul(AX[axis], len));
  return cyl(c, axis, len, r, o) + ellipse(near, axis, ri, { fill: SHADE2, w: THIN });
};

// Generatrices visibles sobre un cilindro (estrías, dibujo de banda…)
const generatrices = (c, axis, len, r, n, { w = THIN, from = 0, to = 1 } = {}) => {
  const [u, v] = BASIS[axis];
  const a = AX[axis];
  let s = "";
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const nrm = add(mul(u, Math.cos(t)), mul(v, Math.sin(t)));
    if (dot(nrm, VIEW) < 0.15) continue;
    const p = add(c, mul(nrm, r));
    s += line3(add(p, mul(a, len * from)), add(p, mul(a, len * to)), { w });
  }
  return s;
};

// Caja isométrica: o es la esquina trasera inferior; w a lo largo de x, d de y, h de z.
const box = (o, w, d, h, { top = "#fff", sx = SHADE2, sy = SHADE, lw = LINE } = {}) => {
  const P = (x, y, z) => pr(add(o, [x, y, z]));
  return (
    poly([P(0, 0, h), P(w, 0, h), P(w, d, h), P(0, d, h)], { fill: top, w: lw }) +
    poly([P(w, 0, 0), P(w, d, 0), P(w, d, h), P(w, 0, h)], { fill: sx, w: lw }) +
    poly([P(0, d, 0), P(w, d, 0), P(w, d, h), P(0, d, h)], { fill: sy, w: lw })
  );
};

// Hélice (muelle) alrededor de un eje z
const helix = (c, r, h, vueltas, { w = 1.6 } = {}) => {
  const n = vueltas * 40, out = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / 40) * Math.PI * 2;
    out.push(add(c, [r * Math.cos(t), r * Math.sin(t), (i / n) * h]));
  }
  return path3(out, { w });
};

// ── Hoja de plano ──────────────────────────────────────────────
const W = 1200, H = 800;
const FONT = "Arial, Helvetica, sans-serif";

// Globo de referencia: número dentro de un círculo y guía hasta la pieza.
const globo = (n, ancla3, pos) => {
  const a = pr(ancla3);
  const [lx, ly] = pos;
  const d = Math.hypot(a[0] - lx, a[1] - ly) || 1;
  const bx = lx + ((a[0] - lx) / d) * 15, by = ly + ((a[1] - ly) / d) * 15;
  return {
    svg: `<g class="globo">${line2([bx, by], a, { w: 0.9 })}<circle cx="${f(a[0])}" cy="${f(a[1])}" r="2.4" fill="${INK}"/>` +
      `<circle cx="${lx}" cy="${ly}" r="15" fill="#fff" stroke="${INK}" stroke-width="1.4"/>` +
      `<text x="${lx}" y="${ly + 5.5}" font-family="${FONT}" font-size="16" font-weight="700" fill="${INK}" text-anchor="middle">${n}</text></g>`,
    pin: { number: n, x: +((lx / W) * 100).toFixed(2), y: +((ly / H) * 100).toFixed(2), ax: +((a[0] / W) * 100).toFixed(2), ay: +((a[1] / H) * 100).toFixed(2) },
  };
};

const cajetin = ({ lamina, total, titulo, piezas, nota }) => {
  const x = W - 404, y = H - 120, w = 380, h = 96;
  const t = (tx, ty, s, size = 10, weight = 400, color = "#5b6475", anchor = "start") =>
    `<text x="${tx}" y="${ty}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${s}</text>`;
  return `<g class="cajetin">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="${INK}" stroke-width="1.4"/>
    <line x1="${x}" y1="${y + 30}" x2="${x + w}" y2="${y + 30}" stroke="${INK}" stroke-width="0.8"/>
    <line x1="${x}" y1="${y + 66}" x2="${x + w}" y2="${y + 66}" stroke="${INK}" stroke-width="0.8"/>
    <line x1="${x + 290}" y1="${y + 30}" x2="${x + 290}" y2="${y + 66}" stroke="${INK}" stroke-width="0.8"/>
    <line x1="${x + 190}" y1="${y + 66}" x2="${x + 190}" y2="${y + h}" stroke="${INK}" stroke-width="0.8"/>
    ${t(x + 10, y + 20, "KVITOVA DDS-OD · TRICICLO ELÉCTRICO DE CARGA 72 V", 11, 700, INK)}
    ${t(x + 10, y + 44, "GRUPO", 8)}
    ${t(x + 10, y + 59, titulo, 13, 700, INK)}
    ${t(x + 300, y + 42, "LÁMINA", 8)}
    ${t(x + 335, y + 60, `${String(lamina).padStart(2, "0")}/${String(total).padStart(2, "0")}`, 20, 700, INK, "middle")}
    ${t(x + 10, y + 79, `${piezas} REFERENCIAS · DIBUJO SIN ESCALA`, 8.5)}
    ${t(x + 10, y + 90, nota, 8.5)}
    ${t(x + 200, y + 79, "IMPACTO AUTOMOTRIZ", 9, 700, INK)}
    ${t(x + 200, y + 90, "Catálogo de repuestos · Rev. B", 8.5)}
  </g>`;
};

const hoja = (titulo, cuerpo, meta) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Despiece Kvitova DDS-OD: ${titulo}">
  <rect width="${W}" height="${H}" fill="#fff"/>
  <rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="none" stroke="${INK}" stroke-width="1.2"/>
  <g fill="none" stroke-linejoin="round">${cuerpo}</g>
  ${cajetin({ titulo, ...meta })}
</svg>
`;

module.exports = {
  INK, SHADE, SHADE2, THIN, LINE, W, H, FONT,
  setOrigin, setScale, origen, escala, pr, add, mul, f, pts, poly, line2, line3, path3, eje, ring, ellipse, cyl, tube, generatrices, box, helix, globo, hoja, hull,
};
