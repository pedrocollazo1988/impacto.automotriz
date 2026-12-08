import { Fragment } from "react";

/**
 * Titular con la palabra clave en el naranja de énfasis, como el banner de la
 * portada («…A LA PRIMERA.» en naranja). Así todas las páginas hablan igual.
 *
 * Desde el panel se elige qué resaltar escribiéndolo entre asteriscos
 * («Repuestos *para toda Cuba*»). Si el texto tiene saltos de línea, se
 * resalta la última línea (como en la portada). Si no hay ni lo uno ni lo
 * otro, se resalta la última palabra.
 */
export default function TituloEnfasis({ texto }: { texto: string }) {
  const limpio = (texto ?? "").trim();
  if (!limpio) return null;
  const naranja = (s: string, k: number | string) => <span key={k} className="text-enfasis">{s}</span>;

  if (limpio.includes("*")) {
    return <>{limpio.split(/\*([^*]+)\*/).map((trozo, i) => (i % 2 ? naranja(trozo, i) : <Fragment key={i}>{trozo.replace(/\*/g, "")}</Fragment>))}</>;
  }
  const lineas = limpio.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lineas.length > 1) {
    return <>{lineas.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{i === lineas.length - 1 ? naranja(l, "e") : l}</Fragment>)}</>;
  }
  const m = limpio.match(/^(.*\s)(\S+)$/s);
  if (!m) return <>{limpio}</>;
  return <>{m[1]}{naranja(m[2], "e")}</>;
}
