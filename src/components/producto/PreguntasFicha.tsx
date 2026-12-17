import Link from "next/link";
import Icon from "@/components/brand/Icon";
import type { Item } from "@/lib/contenido";

/** Acordeón de preguntas frecuentes (las mismas del panel, sección «faq»). */
export default function PreguntasFicha({ titulo, items, verTodas, columnas = false }: { titulo: string; items: Item[]; verTodas: string; columnas?: boolean }) {
  if (!items.length) return null;
  return (
    <section className="mt-12" aria-labelledby="faq-ficha">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="faq-ficha" className={columnas ? "sec-title font-display text-2xl font-extrabold text-navy sm:text-3xl" : "font-display text-xl font-extrabold text-navy"}>{titulo}</h2>
        <Link href="/preguntas-frecuentes" className="inline-flex items-center gap-1.5 text-sm font-bold text-[color:var(--color-action-deep)] hover:underline">
          {verTodas} <Icon name="arrowRight" size={14} />
        </Link>
      </div>
      <div className={`mt-4 grid gap-3 ${columnas ? "lg:grid-cols-2" : ""}`}>
        {items.map((it) => (
          <details key={it.titulo} className="faq-item card group self-start p-0 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer items-center justify-between gap-4 px-5 py-4 font-display font-bold text-navy">
              <span className="flex items-center gap-3"><Icon name="info" size={17} className="shrink-0 text-[color:var(--color-action-deep)]" />{it.titulo}</span>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500 transition duration-300 group-open:rotate-45 group-open:bg-[color:var(--color-emphasis)] group-open:text-[#061a3d]"><Icon name="plus" size={16} /></span>
            </summary>
            <p className="faq-respuesta px-5 pb-5 leading-relaxed text-slate-600">{it.texto}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
