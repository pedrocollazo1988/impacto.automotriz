// Trae al compilar las fotos y vídeos que viven en el repositorio de GitHub y
// faltan en la copia de GitLab (el conector de GitLab solo sube texto). Cada
// fichero se descarga de un commit fijo y se comprueba su SHA-256, así que no
// puede cambiar por el camino. Si ya está en public/ con el mismo contenido no
// se descarga. Nunca rompe la compilación: si falla, avisa y sigue.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const BASE = "https://raw.githubusercontent.com/pedrocollazo1988/impacto.automotriz";

const FONDO_BLANCO = "be6381c1b29831d9471c23e608b40387aeea47bb";
const VIDEO = "a6e8f503c572e11919874a5bb0e41211fc2b2e71";
const GIRO_360 = "177cbec1b2d18c1fb11116670b26e9004bb8b4b5";
const FUENTE_ANCHA = "b029b54ad2e0c7479d674e64ff25a8b3b5b707de";

// Ruta, SHA-256 y commit de GitHub del que se trae cada fichero.
const MEDIOS = [
  // Despiece sobre fotos reales del triciclo Kvitova (fondo blanco).
  ["public/kvitova/despiece-cabina.webp", "1a0d373d292e04b2fef96c3a8436c5d214891a9a74ed4b3412d9c686e23bdc0f", FONDO_BLANCO],
  ["public/kvitova/despiece-frente.webp", "fd1a19cf2ee4ce96da8146ed83c51cfaa6dc4e23bc332c64f666cd4e085f3157", FONDO_BLANCO],
  ["public/kvitova/despiece-lateral.webp", "387467806680a1d2f140e34ff48e4acaf24dbd7a1622fb8bd071140f190e2f9b", FONDO_BLANCO],
  ["public/kvitova/despiece-tolva.webp", "e722734e7e90b9a9f5dcfe85f56b27a4bd22047a18711233788f487e3734d1d4", FONDO_BLANCO],
  ["public/kvitova/despiece-trasera.webp", "7fb298fd387edbe09dbb0c5d6ae1b36948519f3bd90a0fec647848214bcc091d", FONDO_BLANCO],
  // Vídeo de presentación del Kvitova y su póster.
  ["public/kvitova/presentacion-poster.webp", "96321ba1cbebbbe31dce771704bc6580c35300a4e814464667083c8d21ba96d7", VIDEO],
  ["public/kvitova/presentacion.mp4", "97245d44b848cc0e2e0e8056c665bbcdc110a9fe12aad4e280a6ec37685e1adb", VIDEO],
  // Giro 360° de estudio del Kvitova para el banner de la portada.
  ["public/kvitova/giro-360-poster.webp", "3665bdca4f10b0e61f2122a47563d3dccbc7180313a4a87e241b7ab135c50d46", GIRO_360],
  ["public/kvitova/giro-360.mp4", "fbdd2f672a893264f3ce4116541e69ec0a6ebc53d55a9e868158f6e577c61baa", GIRO_360],
  ["public/kvitova/giro-360.webm", "249fbe383a432299ad6f64028c8a4b61a8c58a986ff929116386eccd6b7259b7", GIRO_360],
  // Archivo con eje de anchura (titulares expandidos). Si no llega, se queda
  // la fuente anterior en el mismo sitio y la compilación sigue igual.
  ["src/app/fonts/archivo-latin.woff2", "401574ad4b90a1c960dfa95e83887288e639cffa35e8c3000457c6b102a55ed4", FUENTE_ANCHA],
].map(([ruta, sha256, commit]) => ({ ruta, sha256, commit }));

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
