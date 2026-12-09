// Vista general explosionada del Kvitova DDS-OD azul: el vehículo completo con
// sus grupos separados lo justo para ver cada pieza, y un globo por referencia.
// Ejes del modelo: y hacia delante (morro abajo a la izquierda), x hacia la
// derecha del conductor, z hacia arriba. Medidas en unidades de dibujo (~5 mm).
const g = require("./geo.cjs");
const { INK, SHADE, SHADE2, THIN, setOrigin, setScale, pr, add, line3, path3, eje, ellipse, cyl, box, helix, globo, poly, generatrices } = g;

// Azul de la carrocería del Kvitova
const AZ = { top: "#8fb3e3", lado: "#4f86cf", sombra: "#3a6db3" };
const azul = { top: AZ.top, sx: AZ.sombra, sy: AZ.lado };
const gris = { top: "#f4f5f7", sx: "#c9ced8", sy: "#dfe3ea" };

const cara = (P, o) => poly(P.map(pr), o);
const barra = (a, b, r, { fill = "#fff" } = {}) => {
  const A = pr(a), B = pr(b);
  const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1;
  const nx = (-dy / d) * r, ny = (dx / d) * r;
  return poly([[A[0] + nx, A[1] + ny], [B[0] + nx, B[1] + ny], [B[0] - nx, B[1] - ny], [A[0] - nx, A[1] - ny]], { fill }) +
    `<circle cx="${g.f(B[0])}" cy="${g.f(B[1])}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${g.LINE}"/>`;
};
const cable = (P, w = 1.8) => {
  const q = P.map(pr);
  let d = `M${g.f(q[0][0])} ${g.f(q[0][1])}`;
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1], b = q[i], mx = (a[0] + b[0]) / 2;
    d += ` C${g.f(mx)} ${g.f(a[1])} ${g.f(mx)} ${g.f(b[1])} ${g.f(b[0])} ${g.f(b[1])}`;
  }
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 2}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round"/>`;
};
const grupo = (id, s) => `<g id="${id}">${s}</g>`;

// Rueda montada (cubierta + rin) con el eje en x; c es el centro de la cara interior.
const rueda = (c, r = 46, ancho = 22) => {
  let s = cyl(c, "x", ancho, r);
  s += generatrices(c, "x", ancho, r, 56, { w: 1.3, from: 0.15, to: 0.85 });
  const f = add(c, [ancho, 0, 0]);
  s += ellipse(f, "x", r * 0.66, { fill: SHADE, w: THIN });
  s += ellipse(f, "x", r * 0.3, { fill: "#fff", w: THIN });
  s += ellipse(f, "x", r * 0.11, { fill: SHADE2, w: THIN });
  return s;
};

function general() {
  setScale(0.72);
  setOrigin(500, 500);
  const G = [];
  const anclas = [];
  const pin = (n, a) => anclas.push({ n, a: pr(a), a3: a, o: [...g.origen()], k: g.escala() });
  let s = "";

  // ── Lado lejano: baterías y rueda trasera izquierda ──
  let bat = "";
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) {
    const p = [-300 + i * 42, -10 + r * 30, 150];
    bat += box(p, 36, 26, 38);
    bat += cyl(add(p, [8, 13, 38]), "z", 4, 3, { face: SHADE2 });
    bat += cyl(add(p, [28, 13, 38]), "z", 4, 3, { face: SHADE2 });
  }
  s += eje([-180, 25, 170], [-120, 25, 170]);
  s += grupo("kvi-ele-02", bat);
  pin(5, [-216, 46, 170]);

  s += rueda([-196, -220, 46]);

  // ── Chasis (referencia, no se vende) ──
  let ch = "";
  for (const x of [-60, 50]) ch += box([x, -330, 92], 10, 450, 10, gris);
  ch += barra([0, 120, 100], [0, 196, 168], 6, { fill: "#dfe3ea" });
  ch += box([-60, -330, 92], 120, 10, 10, gris);
  s += ch;

  // ── Ballestas traseras ──
  let bal = "";
  for (const x of [-66, 56]) {
    for (let k = 0; k < 3; k++) {
      const len = 200 - k * 50, z = 72 - k * 6, n = 18, top = [];
      for (let i = 0; i <= n; i++) { const y = -220 - len / 2 + (i / n) * len; const dz = 14 * Math.pow((y + 220) / 100, 2); top.push([x, y, z + dz]); }
      bal += cara(top.map((p) => [p[0], p[1], p[2] + 4]).concat(top.slice().reverse()), { fill: SHADE, w: THIN });
      bal += cara(top.map((p) => [p[0] + 10, p[1], p[2] + 4]).concat(top.slice().reverse().map((p) => [p[0] + 10, p[1], p[2]])), { fill: "#fff", w: THIN });
    }
  }
  s += grupo("kvi-sus-02", bal);
  pin(13, [66, -300, 80]);

  // ── Eje trasero con diferencial y reductora, motor encima ──
  let ej = "";
  ej += cyl([-172, -220, 46], "x", 140, 7);
  ej += cyl([-32, -220, 46], "x", 56, 26);
  ej += box([24, -244, 24], 28, 48, 48);
  ej += cyl([52, -220, 46], "x", 110, 7);
  s += grupo("kvi-mot-02", ej);
  pin(2, [-100, -220, 53]);

  s += eje([38, -220, 72], [38, -220, 120]);
  let mo = cyl([38, -220, 120], "z", 4, 30);
  mo += cyl([38, -220, 124], "z", 48, 26);
  mo += generatrices([38, -220, 124], "z", 48, 26, 36, { from: 0.12, to: 0.88 });
  mo += cyl([38, -220, 172], "z", 6, 8, { face: SHADE2 });
  s += grupo("kvi-mot-01", mo);
  pin(1, [64, -220, 150]);

  // amortiguadores traseros
  let am = "";
  for (const x of [-92, 86]) {
    am += cyl([x, -170, 52], "z", 40, 7);
    am += cyl([x, -170, 92], "z", 22, 3);
    am += cyl([x, -170, 114], "z", 20, 8);
    am += helix([x, -170, 58], 11, 70, 5, { w: 1.6 });
  }
  s += grupo("kvi-sus-03", am);
  pin(14, [97, -170, 100]);

  // ── Tolva de carga, levantada sobre el chasis ──
  for (const [x, y] of [[-100, -60], [100, -60], [100, -330]]) s += eje([x, y, 112], [x, y, 250]);
  const L = 280, A = 220, Al = 62, e = 5, T = [-110, -330, 250];
  let to = "";
  to += box(T, e, L, Al, azul);
  to += box(T, A, e, Al, azul);
  to += box(T, A, L, e, gris);
  to += box(add(T, [A - e, 0, 0]), e, L, Al, azul);
  to += box(add(T, [0, L - e, 0]), A, e, Al, azul);
  for (let i = 1; i < 6; i++) to += line3(add(T, [A, (i * L) / 6, 6]), add(T, [A, (i * L) / 6, Al - 6]), { w: 1.6, stroke: "#20467f" });
  for (let i = 1; i < 4; i++) to += line3(add(T, [(i * A) / 4, L, 6]), add(T, [(i * A) / 4, L, Al - 6]), { w: 1.6, stroke: "#20467f" });
  // barandilla
  for (const [a, b] of [[[0, 0], [A, 0]], [[A, 0], [A, L]], [[0, 0], [0, L]]]) to += line3(add(T, [a[0], a[1], Al + 26]), add(T, [b[0], b[1], Al + 26]), { w: 3.2 });
  for (const p of [[0, 0], [A, 0], [A, L / 2], [A, L], [0, L]]) to += line3(add(T, [p[0], p[1], Al]), add(T, [p[0], p[1], Al + 26]), { w: 2.4 });
  s += grupo("kvi-car-01", to);
  pin(18, [110, -200, 270]);

  // ── Cabina: cajón del asiento, banca y respaldo ──
  s += box([-56, 10, 100], 112, 56, 60, azul);
  let as = "";
  s += eje([0, 38, 160], [0, 38, 186]);
  as += box([-60, 16, 186], 120, 46, 12, gris);
  as += box([-60, 10, 198], 120, 10, 60, gris);
  s += grupo("kvi-car-02", as);
  pin(19, [-20, 40, 198]);

  // palancas junto al asiento: selector de fuerza y freno de estacionamiento
  let sel = barra([64, 30, 140], [76, 30, 200], 3.2);
  sel += cyl([74, 30, 196], "z", 18, 6);
  s += grupo("kvi-mot-03", sel);
  pin(3, [76, 30, 205]);
  let fe = barra([64, 58, 130], [84, 62, 186], 4);
  fe += cyl([76, 62, 180], "x", 22, 6);
  s += grupo("kvi-fre-03", fe);
  pin(17, [92, 62, 183]);

  // ── Controlador y convertidor, sacados al lado derecho ──
  s += eje([56, 30, 120], [170, 30, 120]);
  let co = box([170, 10, 110], 64, 40, 18);
  for (let i = 0; i < 7; i++) co += box([174 + i * 8.6, 14, 128], 4, 32, 6, { lw: THIN });
  co += cable([[234, 20, 116], [262, 10, 96], [272, 30, 80]], 1.4);
  s += grupo("kvi-ele-01", co);
  pin(4, [200, 30, 134]);
  let dc = box([186, 70, 92], 36, 24, 12);
  for (let i = 0; i < 4; i++) dc += box([190 + i * 8, 73, 104], 4, 18, 5, { lw: THIN });
  dc += cable([[222, 82, 98], [250, 96, 80]], 1.2);
  s += grupo("kvi-ele-04", dc);
  pin(7, [204, 94, 98]);

  // ── Rueda trasera derecha explosionada: zapatas, cubierta, cámara, rin ──
  s += eje([150, -220, 46], [340, -220, 46]);
  let za = cyl([166, -220, 46], "x", 10, 34);
  za += ellipse([176, -220, 46], "x", 26, { fill: SHADE, w: THIN });
  za += ellipse([176, -220, 46], "x", 9, { fill: SHADE2, w: THIN });
  s += grupo("kvi-fre-01", za);
  pin(15, [171, -220, 80]);
  let cu = cyl([200, -220, 46], "x", 24, 48);
  cu += generatrices([200, -220, 46], "x", 24, 48, 60, { w: 1.3, from: 0.15, to: 0.85 });
  cu += ellipse([224, -220, 46], "x", 32, { fill: SHADE2, w: g.LINE });
  s += grupo("kvi-rue-01", cu);
  pin(9, [212, -220, 94]);
  let ca = g.tube([250, -220, 46], "x", 8, 40, 28);
  ca += cyl([254, -220, 14], "z", 8, 2.6);
  s += grupo("kvi-rue-02", ca);
  pin(10, [258, -244, 46]);
  let ri = cyl([280, -220, 46], "x", 16, 33);
  ri += ellipse([296, -220, 46], "x", 24, { fill: SHADE, w: THIN });
  ri += ellipse([296, -220, 46], "x", 9, { fill: "#fff", w: THIN });
  for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + (i * Math.PI) / 2; ri += ellipse([296, -220 + Math.cos(t) * 15, 46 + Math.sin(t) * 15], "x", 2.2, { fill: INK, w: 0.4 }); }
  s += grupo("kvi-rue-03", ri);
  pin(11, [296, -240, 36]);

  // ── Piso, pedal de freno y varilla ──
  s += box([-46, 66, 96], 92, 120, 6, gris);
  let pe = box([14, 140, 102], 18, 22, 4);
  pe += barra([23, 150, 102], [23, 130, 86], 3);
  pe += barra([23, 130, 86], [23, -150, 80], 2);
  s += grupo("kvi-fre-02", pe);
  pin(16, [23, 151, 106]);

  // ── Frente: escudo azul, horquilla, rueda delantera, faro, manillar ──
  let fr = "";
  fr += rueda([-11, 236, 46], 46, 22);
  s += fr;
  let ho = "";
  for (const x of [-20, 20]) {
    ho += cyl([x, 236, 46], "z", 70, 7);
    ho += cyl([x, 236, 116], "z", 104, 5);
  }
  ho += box([-28, 228, 176], 56, 16, 10, gris);
  ho += box([-28, 228, 212], 56, 16, 10, gris);
  s += grupo("kvi-sus-01", ho);
  pin(12, [27, 236, 90]);
  // escudo delantero y guardabarros (carrocería azul)
  s += cara([[-48, 186, 104], [48, 186, 104], [40, 196, 222], [-40, 196, 222]], { fill: AZ.lado });
  s += cara([[-14, 216, 104], [14, 216, 104], [14, 256, 96], [-14, 256, 96]], { fill: AZ.top, w: THIN });
  // switch de encendido en el escudo
  let sw = cyl([24, 190, 176], "y", 8, 7, { face: SHADE2 });
  sw += cara([[23, 198, 174], [25, 198, 174], [25, 198, 179], [23, 198, 179]], { fill: INK, w: 0.4 });
  s += grupo("kvi-man-03", sw);
  pin(23, [24, 198, 176]);
  // faro
  s += cyl([0, 236, 232], "y", 16, 15, { face: "#f3f6fb" });
  s += ellipse([0, 252, 232], "y", 9, { fill: "#fff", w: THIN });

  // manillar con puño acelerador y display
  s += eje([0, 230, 250], [0, 230, 272]);
  let ma = barra([-96, 226, 274], [60, 226, 274], 2.6);
  ma += cyl([60, 226, 274], "x", 36, 6);
  ma += generatrices([60, 226, 274], "x", 36, 6, 18, { from: 0.1, to: 0.9 });
  ma += box([52, 218, 268], 10, 16, 12);
  s += grupo("kvi-man-01", ma);
  pin(21, [82, 226, 280]);
  let di = box([-24, 214, 280], 48, 16, 24);
  di += cara([[-20, 230, 284], [20, 230, 284], [20, 230, 300], [-20, 230, 300]], { fill: SHADE, w: THIN });
  for (let i = 0; i < 5; i++) di += cara([[-16 + i * 5, 230, 287], [-13 + i * 5, 230, 287], [-13 + i * 5, 230, 289 + i * 1.6], [-16 + i * 5, 230, 289 + i * 1.6]], { fill: INK, w: 0.3 });
  s += grupo("kvi-man-02", di);
  pin(22, [0, 230, 304]);

  // ── Parabrisas, postes y techo levantado ──
  let te = "";
  for (const [x, y] of [[-62, 14], [62, 14]]) te += barra([x, y, 258], [x, y, 352], 2.4);
  te += cara([[-58, 198, 230], [58, 198, 230], [54, 176, 344], [-54, 176, 344]], { fill: "#eef4fb" });
  te += line3([-20, 192, 300], [10, 184, 250], { w: THIN, stroke: "#8aa4c8" });
  te += line3([0, 190, 310], [30, 184, 266], { w: THIN, stroke: "#8aa4c8" });
  for (const [x, y] of [[-66, 10], [66, 10], [66, 186]]) te += eje([x, y, 352], [x, y, 410]);
  te += box([-70, 6, 410], 140, 186, 7, azul);
  s += grupo("kvi-car-03", te);
  pin(20, [0, 100, 417]);

  // ── Sueltos: cargador y extensor de rango (solo híbrido) ──
  setOrigin(140, 640);
  let cg = box([0, 0, 0], 64, 38, 24);
  for (let i = 0; i < 5; i++) cg += line3([8 + i * 10, 6, 24], [8 + i * 10, 32, 24], { w: THIN });
  cg += cable([[64, 20, 8], [100, 40, -10], [120, 20, -24]], 1.4);
  cg += box([116, 14, -32], 14, 10, 10);
  s += grupo("kvi-ele-03", cg);
  pin(6, [32, 38, 12]);

  setOrigin(740, 690);
  let ex = box([0, 0, 0], 70, 50, 50);
  ex += cyl([8, 25, 50], "x", 46, 14);
  ex += cyl([10, 40, 64], "z", 6, 6, { face: SHADE2 });
  for (let i = 0; i < 4; i++) ex += line3([70, 8 + i * 10, 8], [70, 8 + i * 10, 38], { w: THIN });
  s += grupo("kvi-ele-05", ex);
  pin(8, [35, 50, 25]);

  // Globos alrededor del dibujo, en el mismo orden angular que sus anclas: así
  // las guías no se cruzan. Se prueban todos los giros y se queda el más corto.
  const C0 = [560, 400];
  const ang = (p) => Math.atan2(p[1] - C0[1], p[0] - C0[0]);
  const borde = [];
  const paso = 6;
  const libre = (x, y) => !(x > 770 && y > 650);
  for (let x = 60; x <= 1140; x += paso) { borde.push([x, 46]); if (libre(x, 754)) borde.push([x, 754]); }
  for (let y = 46; y <= 754; y += paso) { borde.push([46, y]); if (libre(1154, y)) borde.push([1154, y]); }
  borde.sort((a, b) => ang(a) - ang(b));
  // muestras equiespaciadas en el ángulo del contorno
  const N = anclas.length;
  anclas.sort((a, b) => ang(a.a) - ang(b.a));
  let mejor = null;
  for (let rot = 0; rot < borde.length; rot += 3) {
    const huecos = [];
    for (let i = 0; i < N; i++) huecos.push(borde[(rot + Math.floor((i * borde.length) / N)) % borde.length]);
    let coste = 0;
    anclas.forEach((q, i) => { coste += Math.hypot(q.a[0] - huecos[i][0], q.a[1] - huecos[i][1]); });
    if (!mejor || coste < mejor.coste) mejor = { coste, huecos };
  }
  for (let i = 0; i < N; i++) {
    const q = anclas[i];
    setOrigin(q.o[0], q.o[1]);
    setScale(q.k);
    G.push(globo(q.n, q.a3, mejor.huecos[i]));
  }
  G.sort((a, b) => a.pin.number - b.pin.number);
  return { cuerpo: s, globos: G };
}

module.exports = { general };
