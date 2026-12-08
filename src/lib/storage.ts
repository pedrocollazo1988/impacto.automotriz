import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { HttpError, textoPanel } from "./auth";
import { prisma } from "./prisma";

// Tipos permitidos, validados por los primeros bytes del archivo (no por la extensión ni el tipo que declara el navegador).
const KINDS = [
  { ext: "jpg", mime: "image/jpeg", max: 5, test: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "png", mime: "image/png", max: 5, test: (b: Buffer) => b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" },
  { ext: "webp", mime: "image/webp", max: 5, test: (b: Buffer) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
  // glTF binario: cabecera "glTF" + versión 2 en little-endian.
  { ext: "glb", mime: "model/gltf-binary", max: 25, test: (b: Buffer) => b.subarray(0, 4).toString() === "glTF" && b.readUInt32LE(4) === 2 },
  // glTF en texto: un JSON cuyo campo asset.version empiece por 2.
  { ext: "gltf", mime: "model/gltf+json", max: 25, test: (b: Buffer) => /^\s*\{/.test(b.subarray(0, 64).toString()) && /"version"\s*:\s*"2\./.test(b.subarray(0, 2048).toString()) },
  // MP4 (ISO BMFF): la caja "ftyp" va en los bytes 4-8. Se acepta cualquier
  // marca de vídeo; el navegador decide si puede reproducirlo.
  { ext: "mp4", mime: "video/mp4", max: 40, test: (b: Buffer) => b.subarray(4, 8).toString() === "ftyp" },
  // WebM/Matroska: firma EBML en los primeros 4 bytes.
  { ext: "webm", mime: "video/webm", max: 40, test: (b: Buffer) => b.subarray(0, 4).toString("hex") === "1a45dfa3" },
] as const;

export const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", glb: "model/gltf-binary", gltf: "model/gltf+json", mp4: "video/mp4", webm: "video/webm" };
export const uploadDir = () => path.resolve(process.env.UPLOAD_DIR ?? "./uploads");

type Fila = { mime: string; data: Uint8Array };

export async function readMedia(name: string): Promise<Fila | null> {
  const f = await prisma.mediaFile.findUnique({ where: { id: name }, select: { mime: true, data: true } });
  if (f) return f;
  try {
    return { mime: MIME[name.split(".").pop() ?? ""] ?? "application/octet-stream", data: await fs.readFile(path.join(uploadDir(), name)) };
  } catch { return null; }
}

// Con BLOB_READ_WRITE_TOKEN guarda en Vercel Blob; sin él, en la base de datos.
// El disco (UPLOAD_DIR) queda como respaldo si la base rechaza el archivo.
async function store(name: string, buf: Buffer, mime: string) {
  if (process.env.BLOB_READ_WRITE_TOKEN) return (await put(`productos/${name}`, buf, { access: "public", contentType: mime })).url;
  try {
    const datos = { mime, size: buf.length, data: new Uint8Array(buf) };
    await prisma.mediaFile.upsert({ where: { id: name }, create: { id: name, ...datos }, update: datos });
    return `/media/${name}`;
  } catch {
    await fs.mkdir(uploadDir(), { recursive: true });
    await fs.writeFile(path.join(uploadDir(), name), buf);
    return `/media/${name}`;
  }
}

export async function saveUpload(file: File) {
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = KINDS.find((k) => k.test(buf));
  if (!kind) throw new HttpError(415, await textoPanel("Formato no admitido (usa JPG, PNG, WebP, GLB, glTF, MP4 o WebM)", "Unsupported format (use JPG, PNG, WebP, GLB, glTF, MP4 or WebM)"));
  if (buf.length > kind.max * 1024 * 1024) throw new HttpError(413, await textoPanel(`El archivo supera ${kind.max} MB`, `The file exceeds ${kind.max} MB`));
  return store(`${crypto.randomUUID()}.${kind.ext}`, buf, kind.mime);
}
