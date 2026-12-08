// Contenido de cada lámina. Cada función devuelve { cuerpo, globos } y el
// generador se encarga de la hoja y del cajetín.
const g = require("./geo.cjs");
const { INK, SHADE, SHADE2, THIN, setOrigin, pr, add, line3, path3, eje, ellipse, cyl, tube, generatrices, box, helix, globo, ring, poly } = g;

const grupo = (id, s) => `<g id="${id}">${s}</g>`;

/* ───────── Ruedas: neumático, cámara y rin, explosionados sobre el eje ───────── */
function ruedas() {
  setOrigin(600, 400);
  const yT = -330, yC = -90, yR = 130; // posiciones a lo largo del eje y
  let s = eje([0, yT - 80, 0], [0, yR + 200, 0]);

  // 1 · Neumático
  const RT = 170, RB = 108, WT = 100;
  let n = g.cyl([0, yT, 0], "y", WT, RT);
  n += generatrices([0, yT, 0], "y", WT, RT, 64, { w: 1.6, from: 0.12, to: 0.88 });
  // flanco: hombro y talón
  n += ellipse([0, yT + WT, 0], "y", RT - 16, { fill: "none", w: THIN });
  n += ellipse([0, yT + WT, 0], "y", RB + 14, { fill: "none", w: THIN });
  n += ellipse([0, yT + WT, 0], "y", RB, { fill: SHADE2, w: g.LINE });
  s += grupo("parte-01", n);

  // 2 · Cámara de aire con válvula
  let c = g.tube([0, yC, 0], "y", 34, RB + 26, RB - 18, { face: "#fff" });
  c += ellipse([0, yC + 34, 0], "y", RB + 4, { fill: "none", w: THIN });
  const vBase = [0, yC + 17, -(RB - 18)];
  c += cyl(add(vBase, [0, 0, 0]), "z", 30, 5.5);
  c += cyl(add(vBase, [0, 0, 30]), "z", 10, 7.5, { face: SHADE2 });
  s += grupo("parte-02", c);

  // 3 · Rin de acero 12" con 4 birlos
  const RR = 104;
  let r = g.cyl([0, yR, 0], "y", 70, RR);
  const fR = [0, yR + 70, 0];
  r += ellipse(fR, "y", RR - 12, { fill: "#fff", w: THIN });
  r += ellipse(fR, "y", 80, { fill: g.SHADE, w: THIN });
  r += ellipse(fR, "y", 48, { fill: "#fff", w: g.LINE });
  r += ellipse(fR, "y", 18, { fill: SHADE2, w: THIN });
  for (let i = 0; i < 4; i++) {
    const t = Math.PI / 4 + (i * Math.PI) / 2;
    r += ellipse(add(fR, [Math.cos(t) * 33, 0, Math.sin(t) * 33]), "y", 5, { fill: INK, w: 0.6 });
    // ventanas de aireación
    r += ellipse(add(fR, [Math.cos(t + Math.PI / 4) * 64, 0, Math.sin(t + Math.PI / 4) * 64]), "y", 10, { fill: SHADE2, w: THIN });
  }
  s += grupo("parte-03", r);

  // tuercas de rueda fuera del rin, sobre el mismo eje
  for (let i = 0; i < 4; i++) {
    const t = Math.PI / 4 + (i * Math.PI) / 2;
    const p = add(fR, [Math.cos(t) * 33, 60, Math.sin(t) * 33]);
    s += eje(add(fR, [Math.cos(t) * 33, 0, Math.sin(t) * 33]), p);
    s += cyl(p, "y", 12, 8, { face: SHADE });
  }

  const b = [
    globo(1, [0, yT + WT / 2, RT], [560, 60]),
    globo(2, [0, yC + 34, RB + 20], [430, 150]),
    globo(3, [0, yR + 35, -RR], [300, 700]),
  ];
  return { cuerpo: s, globos: b };
}


// Polígono en un plano dado por puntos 3D
const cara = (P, o) => poly(P.map(pr), o);
// Barra gruesa entre dos puntos (cilindro fino en cualquier dirección)
const barra = (a, b, r, { fill = "#fff" } = {}) => {
  const A = pr(a), B = pr(b);
  const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1;
  const nx = (-dy / d) * r, ny = (dx / d) * r;
  return poly([[A[0] + nx, A[1] + ny], [B[0] + nx, B[1] + ny], [B[0] - nx, B[1] - ny], [A[0] - nx, A[1] - ny]], { fill }) +
    `<circle cx="${g.f(B[0])}" cy="${g.f(B[1])}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${g.LINE}"/>`;
};
// Cable: curva suave entre puntos 3D
const cable = (P, w = 2.2) => {
  const q = P.map(pr);
  let d = `M${g.f(q[0][0])} ${g.f(q[0][1])}`;
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1], b = q[i];
    const mx = (a[0] + b[0]) / 2;
    d += ` C${g.f(mx)} ${g.f(a[1])} ${g.f(mx)} ${g.f(b[1])} ${g.f(b[0])} ${g.f(b[1])}`;
  }
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 2.4}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round"/>`;
};
// Aletas de disipador sobre la cara superior de una caja
const aletas = (o, w, d, n, h) => {
  let s = "";
  for (let i = 0; i < n; i++) s += box(add(o, [8 + (i * (w - 16)) / n, 6, 0]), Math.max(3, (w - 16) / n - 5), d - 12, h, { lw: THIN });
  return s;
};

/* ───────── Propulsión ───────── */
function propulsion() {
  setOrigin(640, 450);
  let s = "";
  let e = "";
  // buje lejano
  e += cyl([-352, 0, 0], "x", 14, 46);
  e += cyl([-338, 0, 0], "x", 280, 17);
  e += cyl([-60, 0, 0], "x", 120, 64);
  e += ellipse([60, 0, 0], "x", 40, { fill: "none", w: THIN });
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; e += ellipse([60, Math.cos(t) * 52, Math.sin(t) * 52], "x", 4, { fill: INK, w: 0.5 }); }
  // caja reductora acoplada al diferencial
  e += box([60, -64, -46], 64, 118, 118);
  e += ellipse([124, -5, 13], "x", 30, { fill: SHADE2, w: THIN });
  e += cyl([124, 0, 0], "x", 210, 17);
  e += cyl([334, 0, 0], "x", 14, 48, { face: "#fff" });
  for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + (i * Math.PI) / 2; e += cyl([348, Math.cos(t) * 30, Math.sin(t) * 30], "x", 18, 4.5); }
  e += ellipse([348, 0, 0], "x", 14, { fill: SHADE2, w: THIN });
  s += eje([-420, 0, 0], [460, 0, 0]);
  s += grupo("parte-02", e);
  const g2 = globo(2, [-200, 0, 17], [300, 560]);

  // motor sobre la reductora, explosionado hacia arriba
  const mc = [92, -5, 200];
  s += eje([92, -5, 72], [92, -5, 400]);
  let m = cyl(mc, "z", 12, 72);
  m += cyl(add(mc, [0, 0, 12]), "z", 130, 62);
  m += generatrices(add(mc, [0, 0, 12]), "z", 130, 62, 40, { from: 0.1, to: 0.9 });
  m += ellipse(add(mc, [0, 0, 142]), "z", 40, { fill: "none", w: THIN });
  m += cyl(add(mc, [0, 0, 142]), "z", 14, 16, { face: SHADE2 });
  m += box(add(mc, [44, 20, 60]), 36, 40, 44);
  m += cable([add(mc, [80, 40, 80]), add(mc, [190, 60, 120]), add(mc, [250, 80, 100])]);
  m += box(add(mc, [246, 72, 88]), 26, 18, 22);
  s += grupo("parte-01", m);
  const g1 = globo(1, add(mc, [-30, 62, 90]), [470, 110]);

  // selector alta/baja con su guaya
  setOrigin(170, 610);
  let k = box([-70, -40, 0], 140, 80, 46);
  k += ellipse([0, 0, 46], "z", 16, { fill: SHADE2, w: THIN });
  k += barra([0, 0, 46], [-30, -10, 170], 5);
  k += cyl([-34, -11, 160], "z", 46, 13);
  k += cable([[70, 20, 20], [170, 40, -10], [230, -40, 40], [300, -60, 10]], 1.8);
  k += cyl([296, -66, 10], "x", 24, 6);
  s += grupo("parte-03", k);
  const g3 = globo(3, [-15, -5, 110], [80, 400]);
  return { cuerpo: s, globos: [g1, g2, g3] };
}

/* ───────── Sistema eléctrico ───────── */
function electronica() {
  let s = "";
  const G = [];
  // 1 · controlador
  setOrigin(250, 200);
  let c = box([0, 0, 0], 190, 110, 44);
  c += aletas([0, 0, 44], 190, 110, 12, 14);
  for (let i = 0; i < 4; i++) c += cyl([190, 18 + i * 24, 14], "x", 12, 6);
  const fin = [[280, 0, 10], [300, 40, -20], [290, 90, -40], [250, 130, -60]];
  for (let i = 0; i < 4; i++) {
    c += cable([[202, 18 + i * 24, 14], fin[i]], 1.6);
    c += box(add(fin[i], [-8, -8, -8]), 22, 16, 16, { lw: THIN });
  }
  s += grupo("parte-01", c);
  G.push(globo(1, [95, 55, 58], [110, 70]));

  // 2 · banco de 6 baterías en serie
  setOrigin(850, 175);
  let b = "";
  const pos = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) pos.push([i * 100, r * 72, 0]);
  for (const p of pos) {
    b += box(p, 86, 60, 88);
    b += box(add(p, [8, 7, 88]), 70, 46, 6, { lw: THIN });
    b += cyl(add(p, [16, 30, 94]), "z", 10, 6, { face: SHADE2 });
    b += cyl(add(p, [70, 30, 94]), "z", 10, 6, { face: SHADE2 });
    b += line3(add(p, [6, 60, 26]), add(p, [80, 60, 26]), { w: THIN });
  }
  for (let r = 0; r < 2; r++) for (let i = 0; i < 2; i++) b += barra([i * 100 + 70, r * 72 + 30, 104], [(i + 1) * 100 + 16, r * 72 + 30, 104], 3);
  b += barra([2 * 100 + 70, 30, 104], [2 * 100 + 70, 72 + 30, 104], 3);
  s += grupo("parte-02", b);
  G.push(globo(2, [200 + 86, 72 + 30, 50], [1130, 330]));

  // 3 · cargador con cable y clavija
  setOrigin(150, 480);
  let k = box([0, 0, 0], 150, 86, 56);
  for (let i = 0; i < 7; i++) k += line3([18 + i * 16, 10, 56], [18 + i * 16, 76, 56], { w: THIN });
  k += cable([[150, 43, 20], [230, 60, -10], [280, 20, -60]], 2);
  k += box([272, 8, -72], 30, 22, 20);
  for (let i = 0; i < 3; i++) k += line3([302, 12 + i * 7, -62], [316, 12 + i * 7, -62], { w: 2 });
  s += grupo("parte-03", k);
  G.push(globo(3, [75, 86, 28], [90, 650]));

  // 4 · convertidor DC-DC
  setOrigin(540, 560);
  let d = box([0, 0, 0], 110, 70, 30);
  d += aletas([0, 0, 30], 110, 70, 8, 10);
  const col = [[0, 14], [0, 28], [0, 42], [0, 56]];
  col.forEach(([x, y], i) => { d += cable([[110, y, 12], [190, y - 30, -10 - i * 10]], 1.4); });
  s += grupo("parte-04", d);
  G.push(globo(4, [55, 70, 15], [470, 720]));

  // 5 · extensor de rango (solo versión híbrida)
  setOrigin(890, 500);
  let x = box([0, 0, 0], 170, 120, 120);
  x += cyl([20, 60, 120], "x", 110, 34);
  x += cyl([132, 60, 120], "x", 10, 22, { face: SHADE2 });
  x += cyl([60, 100, 154], "z", 12, 14, { face: SHADE2 });
  for (let i = 0; i < 6; i++) x += line3([170, 16 + i * 16, 20], [170, 16 + i * 16, 90], { w: THIN });
  x += barra([170, 60, 60], [230, 110, 90], 3);
  x += cyl([226, 108, 80], "z", 16, 10);
  s += grupo("parte-05", x);
  G.push(globo(5, [85, 120, 60], [760, 660]));
  return { cuerpo: s, globos: G };
}

/* ───────── Suspensión ───────── */
function suspension() {
  let s = "";
  const G = [];
  // 1 · horquilla telescópica
  setOrigin(250, 450);
  let h = "";
  const pies = [[0, -55], [0, 55]];
  for (const [x, y] of pies) s += eje([x, y, -10], [x, y, 40]);
  for (const [x, y] of pies) h += cyl([x, y, 40], "z", 300, 15);
  h += box([-26, -82, 220], 52, 164, 24);
  h += box([-26, -82, 300], 52, 164, 24);
  h += cyl([0, 0, 324], "z", 50, 14);
  for (const [x, y] of pies) h += cyl([x, y, 324], "z", 16, 15, { face: SHADE2 });
  for (const [x, y] of pies) {
    h += cyl([x, y, -200], "z", 190, 22);
    h += ellipse([x, y, -10], "z", 15, { fill: SHADE2, w: THIN });
    h += cyl([x, y - 12, -200], "y", 24, 16, { face: SHADE2 });
  }
  s += grupo("parte-01", h);
  G.push(globo(1, [0, 70, 150], [90, 250]));

  // 2 · paquete de ballestas, explosionado en vertical con abrazaderas
  setOrigin(650, 560);
  let l = "";
  const hoja = (len, z, curva, grosor = 10, ancho = 60) => {
    const n = 24, top = [], frente = [];
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + (i / n) * len;
      const zz = z + curva * Math.pow((2 * x) / 320, 2);
      top.push([x, 0, zz + grosor]);
      frente.push([x, ancho, zz]);
    }
    const superior = top.concat(top.slice().reverse().map((p) => [p[0], ancho, p[2]]));
    const fr = frente.map((p) => [p[0], p[1], p[2] + grosor]).concat(frente.slice().reverse());
    return cara(superior, { fill: "#fff", w: THIN }) + cara(fr, { fill: SHADE, w: g.LINE });
  };
  const hojas = [[160, 0], [220, 18], [270, 36], [320, 54]];
  for (const [len, z] of hojas) l += hoja(len, z * 1.6, 40);
  // ojos de la hoja maestra
  for (const sx of [-1, 1]) l += cyl([sx * 170, -4, 54 * 1.6 + 48], "y", 68, 13, { face: SHADE2 });
  // abrazaderas en U
  for (const x of [-30, 30]) {
    l += barra([x, -14, -50], [x, -14, 104], 4);
    l += barra([x, -14, 104], [x, 74, 104], 4);
    l += barra([x, 74, 104], [x, 74, -50], 4);
  }
  l += box([-42, -24, -76], 84, 108, 16);
  s += grupo("parte-02", l);
  G.push(globo(2, [120, 60, 110], [960, 330]));

  // 3 · amortiguador trasero
  setOrigin(1040, 470);
  let a = "";
  a += cyl([0, -12, -170], "y", 24, 14, { face: SHADE2 });
  a += cyl([0, 0, -160], "z", 150, 18);
  a += cyl([0, 0, -10], "z", 90, 6);
  a += cyl([0, 0, 80], "z", 60, 20);
  a += cyl([0, -12, 150], "y", 24, 14, { face: SHADE2 });
  a += helix([0, 0, -120], 30, 190, 6, { w: 2.4 });
  a += cyl([0, 0, -126], "z", 6, 34);
  a += cyl([0, 0, 70], "z", 6, 34);
  s += grupo("parte-03", a);
  G.push(globo(3, [30, 0, 20], [1130, 230]));
  return { cuerpo: s, globos: G };
}

/* ───────── Frenos ───────── */
function frenos() {
  let s = "";
  const G = [];
  // 1 · plato, zapatas y tambor, explosionados sobre el eje de la rueda
  setOrigin(470, 400);
  s += eje([0, -420, 0], [0, 290, 0]);
  let z = cyl([0, -380, 0], "y", 10, 120);
  z += ellipse([0, -370, 0], "y", 22, { fill: SHADE2, w: THIN });
  z += cyl([0, -370, 85], "y", 28, 10, { face: SHADE2 });
  // zapatas (dos medias lunas con su banda)
  const zapata = (a0, a1, y0) => {
    const n = 26, ext = [], int = [], ban = [];
    for (let i = 0; i <= n; i++) {
      const t = a0 + ((a1 - a0) * i) / n;
      ext.push([Math.cos(t) * 92, y0, Math.sin(t) * 92]);
      int.push([Math.cos(t) * 74, y0, Math.sin(t) * 74]);
      ban.push([Math.cos(t) * 100, y0, Math.sin(t) * 100]);
    }
    const W = 36;
    const tira = ban.concat(ban.slice().reverse().map((p) => [p[0], p[1] + W, p[2]]));
    const frente = ban.map((p) => [p[0], p[1] + W, p[2]]).concat(int.slice().reverse().map((p) => [p[0], p[1] + W, p[2]]));
    const banda = ban.map((p) => [p[0], p[1] + W, p[2]]).concat(ext.slice().reverse().map((p) => [p[0], p[1] + W, p[2]]));
    return cara(tira, { fill: SHADE2, w: THIN }) + cara(frente, { fill: "#fff" }) + cara(banda, { fill: SHADE, w: THIN });
  };
  z += zapata(0.25, Math.PI - 0.25, -200);
  z += zapata(Math.PI + 0.25, 2 * Math.PI - 0.25, -200);
  z += path3([[-60, -164, 66], [-45, -164, 74], [-30, -164, 66], [-15, -164, 74], [0, -164, 66], [15, -164, 74], [30, -164, 66], [45, -164, 74], [60, -164, 66]], { w: 1.8 });
  s += grupo("parte-01", z);
  // tambor (referencia, no se vende en esta lámina)
  s += cyl([0, 60, 0], "y", 90, 124);
  s += ellipse([0, 150, 0], "y", 60, { fill: SHADE, w: THIN });
  s += cyl([0, 150, 0], "y", 18, 30, { face: SHADE2 });
  for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + (i * Math.PI) / 2; s += cyl([Math.cos(t) * 44, 150, Math.sin(t) * 44], "y", 16, 5); }
  G.push(globo(1, [0, -164, 100], [560, 70]));

  // 2 · pedal y varilla con sensor de corte
  setOrigin(900, 470);
  let p = "";
  p += cyl([-10, 0, 0], "x", 30, 12);
  p += barra([10, 0, 0], [60, 0, 150], 7);
  p += box([30, -30, 150], 70, 60, 14);
  for (let i = 0; i < 4; i++) p += line3([40 + i * 15, -26, 164], [40 + i * 15, 26, 164], { w: THIN });
  p += barra([10, 0, 0], [40, 0, -50], 6);
  p += cyl([40, -3, -56], "y", 6, 6, { face: SHADE2 });
  p += barra([40, 0, -50], [250, 0, -50], 3.2);
  p += cyl([250, -8, -60], "x", 28, 10);
  p += box([60, -110, 40], 40, 30, 26);
  p += cable([[100, -95, 50], [150, -115, 30], [190, -125, 40]], 1.4);
  s += grupo("parte-02", p);
  G.push(globo(2, [160, 0, -50], [740, 700]));

  // 3 · palanca de freno de estacionamiento con sector dentado
  setOrigin(170, 300);
  let k = "";
  const sector = [];
  for (let i = 0; i <= 40; i++) { const t = Math.PI * 0.55 + (i / 40) * Math.PI * 0.4; const r = i % 2 ? 86 : 91; sector.push([Math.cos(t) * r, 0, Math.sin(t) * r]); }
  sector.push([0, 0, 0]);
  k += cara(sector.map((q) => add(q, [0, 14, 0])), { fill: SHADE2, w: THIN });
  k += cara(sector, { fill: "#fff" });
  k += cyl([0, -8, 0], "y", 40, 12, { face: SHADE2 });
  k += barra([0, 0, 0], [140, 0, 170], 8);
  k += cyl([120, 0, 150], "x", 70, 14);
  k += generatrices([120, 0, 150], "x", 70, 14, 24, { from: 0.15, to: 0.85 });
  s += grupo("parte-03", k);
  G.push(globo(3, [-40, 0, 60], [70, 110]));
  return { cuerpo: s, globos: G };
}

/* ───────── Chasis y carrocería ───────── */
function carroceria() {
  let s = "";
  const G = [];
  // 1 · tolva de carga con volteo
  setOrigin(720, 280);
  const L = 360, A = 250, Al = 110, e = 8;
  let t = "";
  // largueros y bisagras de volteo bajo la tolva
  t += box([20, 40, -26], L - 40, 24, 26);
  t += box([20, A - 64, -26], L - 40, 24, 26);
  for (const y of [52, A - 52]) t += cyl([L - 20, y - 14, -34], "y", 28, 9, { face: SHADE2 });
  t += box([0, 0, 0], L, e, Al, { sy: SHADE });
  t += box([0, 0, 0], e, A, Al);
  t += box([0, 0, 0], L, A, e);
  t += box([L - e, 0, 0], e, A, Al);
  t += box([0, A - e, 0], L, e, Al);
  for (let i = 1; i < 6; i++) t += line3([i * (L / 6), A, 8], [i * (L / 6), A, Al - 8], { w: 2 });
  for (let i = 1; i < 4; i++) t += line3([L, i * (A / 4), 8], [L, i * (A / 4), Al - 8], { w: 2 });
  t += line3([0, A, Al - 18], [L, A, Al - 18], { w: THIN });
  s += grupo("parte-01", t);
  G.push(globo(1, [L / 2, A, Al / 2], [700, 640]));

  // 2 · banca plegable y escalera
  setOrigin(130, 520);
  let a = "";
  a += box([0, 0, 0], 220, 70, 18);
  a += box([0, 0, 18], 220, 18, 90);
  a += box([10, 52, -60], 12, 12, 60);
  a += box([198, 52, -60], 12, 12, 60);
  a += cyl([-10, 9, 10], "x", 240, 4, { face: SHADE2 });
  // escalera trasera
  setOrigin(450, 560);
  a += box([0, 0, 0], 10, 10, 150);
  a += box([110, 0, 0], 10, 10, 150);
  for (let i = 0; i < 4; i++) a += box([10, 0, 20 + i * 36], 100, 10, 7);
  s += grupo("parte-02", a);
  setOrigin(130, 520);
  G.push(globo(2, [60, 10, 100], [80, 390]));
  // 3 · parabrisas y techo, explosionados sobre los postes
  setOrigin(310, 240);
  let c = "";
  c += box([0, 0, 200], 160, 230, 10);
  for (const [x, y] of [[0, 0], [0, 230]]) s += eje([x, y, 120], [x, y, 200]);
  for (const [x, y] of [[0, 0], [0, 230]]) c += cyl([x, y, -40], "z", 160, 5);
  c += cara([[0, 10, -30], [0, 220, -30], [0, 220, 110], [0, 10, 110]], { fill: "#f6f8fb" });
  c += line3([0, 40, 80], [0, 90, 20], { w: THIN });
  c += line3([0, 60, 90], [0, 110, 30], { w: THIN });
  s += grupo("parte-03", c);
  G.push(globo(3, [80, 115, 210], [540, 70]));
  return { cuerpo: s, globos: G };
}

/* ───────── Mandos ───────── */
function mandos() {
  let s = "";
  const G = [];
  // 1 · puño acelerador con selector de 3 velocidades y reversa
  setOrigin(300, 330);
  let p = "";
  p += box([-70, -36, -30], 66, 72, 60);
  p += cyl([-56, 0, 30], "z", 12, 8, { face: SHADE2 });
  p += cyl([-26, 0, 30], "z", 8, 9, { face: "#fff" });
  p += cyl([-4, 0, 0], "x", 170, 24);
  p += generatrices([-4, 0, 0], "x", 170, 24, 30, { from: 0.08, to: 0.92 });
  p += ellipse([166, 0, 0], "x", 10, { fill: SHADE2, w: THIN });
  p += cable([[-70, 0, -10], [-120, 60, -80], [-90, 140, -140]], 2);
  p += box([-100, 130, -158], 26, 20, 20);
  s += grupo("parte-01", p);
  G.push(globo(1, [80, 0, 24], [300, 90]));

  // 2 · display LCD con soporte
  setOrigin(600, 300);
  let d = box([80, 5, -50], 40, 20, 50);
  d += cable([[100, 15, -50], [130, 50, -120], [200, 60, -150]], 1.8);
  d += box([0, 0, 0], 200, 40, 120);
  const pan = [[20, 40, 20], [180, 40, 20], [180, 40, 100], [20, 40, 100]];
  d += cara(pan, { fill: SHADE, w: THIN });
  // barras de nivel de batería y dígitos de 7 segmentos esquemáticos
  for (let i = 0; i < 6; i++) d += cara([[30 + i * 14, 40, 30], [40 + i * 14, 40, 30], [40 + i * 14, 40, 30 + 6 + i * 4], [30 + i * 14, 40, 30 + 6 + i * 4]], { fill: INK, w: 0.5 });
  const dos = (x0) => [[x0, 80], [x0 + 22, 80], [x0 + 22, 60], [x0, 60], [x0, 40], [x0 + 22, 40]];
  const cinco = (x0) => [[x0 + 22, 80], [x0, 80], [x0, 60], [x0 + 22, 60], [x0 + 22, 40], [x0, 40]];
  d += path3(dos(116).map(([x, z]) => [x, 40, z + 4]), { w: 2.6 });
  d += path3(cinco(146).map(([x, z]) => [x, 40, z + 4]), { w: 2.6 });
  s += grupo("parte-02", d);
  G.push(globo(2, [180, 40, 120], [760, 90]));

  // 3 · switch de encendido con dos llaves
  setOrigin(920, 330);
  let k = "";
  k += cyl([0, 0, -70], "z", 70, 26);
  k += generatrices([0, 0, -70], "z", 70, 26, 24, { from: 0.1, to: 0.6 });
  k += cyl([0, 0, 0], "z", 12, 40);
  k += cara([[-4, -14, 12], [4, -14, 12], [4, 14, 12], [-4, 14, 12]], { fill: INK, w: 0.6 });
  k += cable([[20, 0, -60], [70, -40, -100], [100, -60, -150]], 1.6);
  const llave = (o) => {
    const P = [[0, 0], [70, 0], [74, 4], [82, 4], [86, 8], [96, 8], [100, 12], [110, 12], [110, 22], [0, 22]];
    let r = cara(P.map(([x, y]) => add(o, [x, y, 0])), { fill: "#fff", w: THIN });
    r += cara(ring(add(o, [-26, 11, 0]), "z", 30, 40), { fill: SHADE, w: g.LINE });
    r += cara(ring(add(o, [-36, 11, 0]), "z", 8, 30), { fill: "#fff", w: THIN });
    return r;
  };
  setOrigin(1010, 560);
  k += llave([0, 0, 0]);
  k += llave([50, 50, 0]);
  setOrigin(920, 330);
  s += grupo("parte-03", k);
  G.push(globo(3, [0, 26, -30], [1100, 200]));
  return { cuerpo: s, globos: G };
}

module.exports = { propulsion, electronica, ruedas, suspension, frenos, carroceria, mandos };
