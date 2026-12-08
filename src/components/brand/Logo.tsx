"use client";

import Image from "next/image";
import Link from "next/link";
import { usePreferences } from "@/components/site/Preferences";

type Props = { variant?: "dark" | "light"; size?: "sm" | "md" | "lg"; href?: string | null; tagline?: boolean; animated?: boolean; className?: string };

const SIZES = {
  sm: { mark: 34, name: "text-[13px] min-[400px]:text-[15px] sm:text-[17px]", surl: "text-[8px] sm:text-[9px]" },
  md: { mark: 46, name: "text-lg sm:text-[22px]", surl: "text-[9px] sm:text-[10px]" },
  lg: { mark: 72, name: "text-3xl sm:text-4xl", surl: "text-xs" },
};

// El PNG mide 260x165 (1.576:1). Declarar el tamaño CSS real hace que Next emita
// un srcset 1x/2x ajustado en vez de servir 256 px para un símbolo de 54.
const anchoMarca = (alto: number) => Math.round(alto * 1.576);

/**
 * Marca: el símbolo "IA" real del logo y, al lado, la razón social tal como
 * aparece en él: IMPACTO en azul marino, AUTOMOTRIZ en grafito y S.U.R.L.
 * debajo. En modo noche (y sobre fondos oscuros, variant="light") se usa la
 * versión clara del símbolo, que conserva los dos tonos del original.
 * `tagline` se mantiene por compatibilidad; la línea inferior es siempre S.U.R.L.
 */
export default function Logo({ variant = "dark", size = "md", href = "/", animated = false, className = "" }: Props) {
  const { t } = usePreferences();
  const light = variant === "light";
  const s = SIZES[size];
  const marca = (src: string, clase: string) => (
    <Image
      src={src}
      alt=""
      width={anchoMarca(s.mark)}
      height={s.mark}
      priority
      className={`${clase} relative transition-transform duration-300 group-hover/logo:scale-[1.04]`}
      style={{ height: s.mark, width: "auto" }}
    />
  );
  const inner = (
    <span className={`logo ${light ? "logo-light" : "logo-default"} group/logo inline-flex items-center gap-2 sm:gap-2.5 ${className}`}>
      <span className="relative inline-flex shrink-0 items-center justify-center">
        {animated && <span aria-hidden className="absolute -inset-3 rounded-full bg-[conic-gradient(from_0deg,rgba(143,180,234,.5),transparent_35%,transparent_65%,rgba(74,78,85,.4))] blur-md opacity-70 animate-[spin_9s_linear_infinite]" />}
        {light ? marca("/brand/mark-night.png", "logo-mark-light") : (
          <>
            {marca("/brand/mark.png", "logo-mark")}
            {marca("/brand/mark-night.png", "logo-mark-night hidden")}
          </>
        )}
      </span>
      <span className="hidden min-[360px]:flex min-w-0 flex-col leading-none">
        <span className={`logo-name max-[419px]:whitespace-normal whitespace-nowrap font-display font-extrabold uppercase tracking-[0.04em] ${s.name}`}>
          <span className={`logo-impacto ${light ? "text-white" : "text-[color:var(--color-navy)]"}`}>Impacto</span>{" "}
          <span className={`logo-automotriz font-bold ${light ? "text-[#c9cdd3]" : "text-[color:var(--color-graphite)]"}`}>Automotriz</span>
        </span>
        <span className={`logo-surl mt-1 font-mono font-semibold uppercase tracking-[0.34em] ${s.surl} ${light ? "text-[color:var(--color-action-hi)]" : "text-[color:var(--color-navy)]"}`}>
          S.U.R.L.
        </span>
      </span>
      <span className="sr-only min-[360px]:hidden">Impacto Automotriz S.U.R.L.</span>
    </span>
  );
  // Sin aria-label: el nombre accesible sale del texto visible (WCAG 2.5.3).
  return href ? <Link href={href} className="flex min-h-12 min-w-0 shrink items-center lg:min-h-0"><span className="sr-only">{t("chrome.home")}</span>{inner}</Link> : inner;
}
