// Trae al compilar las fotos y vídeos que viven en el repositorio de GitHub y
// faltan en la copia de GitLab (el conector de GitLab solo sube texto). Cada
// fichero se descarga de un commit fijo y se comprueba su SHA-256, así que no
// puede cambiar por el camino. Si ya está en public/ con el mismo contenido no
// se descarga. Nunca rompe la compilación: si falla, avisa y sigue.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const BASE = "https://raw.githubusercontent.com/pedrocollazo1988/impacto.automotriz";

const MEDIOS = [
  // Despiece sobre fotos reales y vídeo de presentación del triciclo Kvitova.
  ...[
    ["public/kvitova/despiece-cabina.webp", "9f04b16b0db796d81886d292bcb9b7ae3b0b7c857b6f8f6a0ba1a53a89ba08db"],
    ["public/kvitova/despiece-frente.webp", "5e34e72c8d7a0b9f452aee5a1cf0e04e8a73aca5ef54edb2f0f51e6f7e255d92"],
    ["public/kvitova/despiece-lateral.webp", "589f7ab0448824c0d2d7d922431bf6cbedb0c6253d9fb797f240d1f634b2e30c"],
    ["public/kvitova/despiece-tolva.webp", "2fe479b8dbc505b087e12baa0b508c68bb4f6aafcbbd66d6ff862316ee065e3e"],
    ["public/kvitova/despiece-trasera.webp", "4ad5ff93a31d8fbaa5560de2f4e80ddd3c9460045e64535902cbb029712526a0"],
    ["public/kvitova/presentacion-poster.webp", "96321ba1cbebbbe31dce771704bc6580c35300a4e814464667083c8d21ba96d7"],
    ["public/kvitova/presentacion.mp4", "97245d44b848cc0e2e0e8056c665bbcdc110a9fe12aad4e280a6ec37685e1adb"],
  ].map(([ruta, sha256]) => ({ ruta, sha256, commit: "a6e8f503c572e11919874a5bb0e41211fc2b2e71" })),
];

const huella = (buf) => createHash("sha256").update(buf).digest("hex");

let traidos = 0, fallos = 0;
for (const m of MEDIOS) {
  const destino = join(process.cwd(), m.ruta);
  if (existsSync(destino) && huella(readFileSync(destino)) === m.sha256) continue;
  try {
    const res = await fetch(`${BASE}/${m.commit}/${m.ruta}`, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (huella(buf) !== m.sha256) throw new Error("la huella SHA-256 no coincide");
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, buf);
    traidos++;
  } catch (e) {
    fallos++;
    console.warn(`[medios] No se pudo traer ${m.ruta}: ${e instanceof Error ? e.message : e}`);
  }
}
console.log(`[medios] ${MEDIOS.length - traidos - fallos} ya estaban, ${traidos} descargados, ${fallos} fallidos.`);
