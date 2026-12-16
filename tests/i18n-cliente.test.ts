import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { DICCIONARIO } from "@/lib/i18n-dict";
import { POR_SECCION, SOLO_SERVIDOR, diccionarioGlobal, diccionarioSeccion } from "@/lib/i18n-cliente";

// Comprueba que recortar los textos que viajan al navegador no deja ningún
// componente cliente enseñando la clave en vez del texto.

const SRC = path.resolve(__dirname, "../src");
const todos = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? todos(p) : /\.(tsx?|mjs)$/.test(n) ? [p] : [];
  });
const archivos = todos(SRC);
const fuente = new Map(archivos.map((f) => [f, readFileSync(f, "utf8")]));
const esCliente = (f: string) => /^\s*["']use client["']/.test(fuente.get(f)!);
const enPanel = (f: string) => f.includes(`${path.sep}app${path.sep}admin`) || f.includes(`${path.sep}components${path.sep}admin`);
const claves = Object.keys(DICCIONARIO.es);

/** Prefijos del diccionario que un archivo nombra con una clave literal o plantilla. */
function prefijosUsados(src: string): Set<string> {
  const out = new Set<string>();
  for (const m of src.matchAll(/["'`]([a-zA-Z0-9]+\.[a-zA-Z0-9.${}_-]+)/g)) {
    const lit = m[1];
    const base = lit.split("${")[0];
    if (claves.some((k) => k === lit || (lit.includes("${") && k.startsWith(base)))) out.add(lit.slice(0, lit.indexOf(".")));
  }
  return out;
}

/** Archivos que importan a `f` (por su ruta con @/ o relativa). */
const importadores = (f: string) => {
  const mod = path.relative(SRC, f).replace(/\.(tsx?|mjs)$/, "").split(path.sep).join("/");
  const nombre = path.basename(mod);
  return archivos.filter((o) => o !== f && (fuente.get(o)!.includes(`"@/${mod}"`) || new RegExp(`from ["']\\./${nombre}["']`).test(fuente.get(o)!) && path.dirname(o) === path.dirname(f)));
};

const dentroDe = (f: string, seccion: string) => f.includes(`${path.sep}(store)${path.sep}${seccion}${path.sep}`);

describe("textos que viajan al navegador", () => {
  const clientes = archivos.filter((f) => esCliente(f) && !enPanel(f));

  it("ningún componente cliente usa textos que solo se mandan al servidor", () => {
    const mal = clientes.flatMap((f) => [...prefijosUsados(fuente.get(f)!)].filter((p) => (SOLO_SERVIDOR as readonly string[]).includes(p)).map((p) => `${path.relative(SRC, f)}: ${p}`));
    expect(mal).toEqual([]);
  });

  it("los textos de una sección solo se usan dentro de esa sección", () => {
    const mal: string[] = [];
    for (const f of clientes) {
      for (const p of prefijosUsados(fuente.get(f)!)) {
        const seccion = POR_SECCION[p];
        if (!seccion || dentroDe(f, seccion)) continue;
        // Componente compartido: todos los que lo importan han de estar en la sección (o en el panel).
        const imp = importadores(f);
        const fuera = imp.filter((o) => !dentroDe(o, seccion) && !enPanel(o));
        if (imp.length === 0 || fuera.length) mal.push(`${path.relative(SRC, f)}: ${p} (importado desde ${fuera.map((o) => path.relative(SRC, o)).join(", ") || "ningún sitio"})`);
      }
    }
    expect(mal).toEqual([]);
  });

  it("cada sección con textos propios tiene su layout que los añade", () => {
    for (const seccion of new Set(Object.values(POR_SECCION))) {
      const layout = path.join(SRC, "app", "(store)", seccion, "layout.tsx");
      expect(fuente.get(layout) ?? "", seccion).toContain(`<TextosSeccion seccion="${seccion}"`);
    }
  });

  it("el diccionario global no lleva textos del panel ni de servidor, y entre global y secciones están todos los demás", () => {
    const global = diccionarioGlobal("es");
    expect(Object.keys(global).some((k) => k.startsWith("adm.") || k.startsWith("seo."))).toBe(false);
    const secciones = [...new Set(Object.values(POR_SECCION))].flatMap((s) => Object.keys(diccionarioSeccion("es", s)));
    const cubiertas = new Set([...Object.keys(global), ...secciones]);
    const faltan = claves.filter((k) => !cubiertas.has(k) && !k.startsWith("adm.") && !(SOLO_SERVIDOR as readonly string[]).includes(k.split(".")[0]));
    expect(faltan).toEqual([]);
  });
});
