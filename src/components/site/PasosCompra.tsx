"use client";

import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";

const CLAVES_PASOS: [string, string, string][] = [
  ["search", "steps.1.title", "steps.1.text"],
  ["check", "steps.2.title", "steps.2.text"],
  ["card", "steps.3.title", "steps.3.text"],
  ["truck", "steps.4.title", "steps.4.text"],
];

/** Cómo comprar: cuatro pasos numerados en tarjetas planas, sin adornos. */
export default function PasosCompra({ eyebrow, title, pasos }: { eyebrow?: string; title?: string; pasos?: [string, string, string][] }) {
  const { t } = usePreferences();
  const eyebrowTexto = eyebrow ?? t("steps.eyebrow");
  const titulo = title ?? t("steps.title");
  const lista = pasos ?? CLAVES_PASOS.map(([ic, claveTitulo, claveTexto]) => [ic, t(claveTitulo), t(claveTexto)] as [string, string, string]);

  return (
    <section className="container-x mt-14 sm:mt-20">
      <span className="eyebrow">{eyebrowTexto}</span>
      <h2 className="h-sec mt-1">{titulo}</h2>
      <ol className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {lista.map(([ic, tituloPaso, texto], i) => (
          <li key={tituloPaso} className="flex gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <span aria-hidden className="font-display text-3xl font-extrabold leading-none text-[color:var(--color-action)]">{String(i + 1).padStart(2, "0")}</span>
            <div className="min-w-0">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[color:var(--color-navy)] text-white">
                <Icon name={ic} size={16} />
              </span>
              <h3 className="mt-3 font-display text-sm font-extrabold uppercase text-navy">{tituloPaso}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{texto}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
