import Link from "next/link";
import type { ReactNode } from "react";
import Icon from "@/components/brand/Icon";
import TituloLetras from "@/components/site/TituloLetras";

export type BotonCierre = { titulo?: string; href?: string | null; icono?: string | null; externo?: boolean };

/**
 * Bloque de cierre de página: banda azul marino con el titular en mayúsculas
 * y los botones a la derecha. El primero va en naranja de énfasis y el resto
 * en contorno claro, igual que el cierre de la portada.
 */
export default function CierreCta({ titulo, texto, botones, extra, className = "mt-12 sm:mt-16" }: {
  titulo: string; texto?: ReactNode; botones: BotonCierre[]; extra?: ReactNode; className?: string;
}) {
  return (
    <section className={`container-x ${className}`}>
      <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[color:var(--color-navy)] p-8 text-white sm:p-10 lg:flex-row lg:items-center">
        <div>
          <TituloLetras texto={titulo} className="font-display text-2xl font-extrabold uppercase leading-tight sm:text-3xl" />
          {texto && <p className="mt-2 max-w-xl text-white/75">{texto}</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          {botones.map((b, i) => {
            const cls = `btn ${i === 0 ? "btn-emphasis" : "btn-outline-light"}`;
            const contenido = <>{b.icono && <Icon name={b.icono} size={18} />}{b.titulo}</>;
            return b.externo
              ? <a key={`${i}-${b.titulo}`} href={b.href || "#"} target="_blank" rel="noopener" className={cls}>{contenido}</a>
              : <Link key={`${i}-${b.titulo}`} href={b.href || "/contacto"} className={cls}>{contenido}</Link>;
          })}
          {extra}
        </div>
      </div>
    </section>
  );
}
