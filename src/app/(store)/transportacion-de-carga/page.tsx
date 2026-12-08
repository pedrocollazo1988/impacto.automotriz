import TituloEnfasis from "@/components/site/TituloEnfasis";
import Link from "next/link";
import CierreCta from "@/components/site/CierreCta";
import { metaPagina } from "@/lib/seo";
import Icon from "@/components/brand/Icon";
import { SITE, telefono, waHref } from "@/lib/site";
import { leerSeccion } from "@/lib/contenido-server";
import { getT } from "@/lib/i18n";

export async function generateMetadata() {
  const { t } = await getT();
  return metaPagina({ ruta: "/transportacion-de-carga", titulo: t("cargo.metaTitle"), descripcion: t("cargo.metaDescription") });
}

const PASOS = [
  ["info", "cargo.step1Title", "cargo.step1Text"],
  ["check", "cargo.step2Title", "cargo.step2Text"],
  ["truck", "cargo.step3Title", "cargo.step3Text"],
] as const;

export default async function TransportacionDeCarga() {
  const { t } = await getT();
  const whatsappMsg = waHref(t("cargo.whatsappMessage"));
  const [hero, servicios, cierre] = await Promise.all([
    leerSeccion("carga-hero"),
    leerSeccion("carga-servicios"),
    leerSeccion("carga-cta"),
  ]);

  return (
    <div>
      <section className="relative overflow-hidden bg-[color:var(--color-navy-deep)] text-white">
        <div aria-hidden className="absolute inset-0 blueprint opacity-60" />
        <div aria-hidden className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[color:var(--color-action)]/20 blur-3xl" />
        <div className="container-x relative py-16">
          <span className="eyebrow eyebrow-light">{hero.eyebrow}</span>
          <h1 className="mt-2 max-w-3xl h-page"><TituloEnfasis texto={hero.title} /></h1>
          <p className="mt-4 max-w-2xl text-lg text-white/75">{hero.subtitle}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/contacto" className="btn btn-emphasis">{t("cargo.quote")}</Link>
            {telefono && (
              <a href={whatsappMsg} target="_blank" rel="noopener" className="btn btn-outline-light">
                <Icon name="whatsapp" size={18} /> {t("cargo.whatsappCta")}
              </a>
            )}
          </div>
        </div>
      </section>

      {servicios.visible && (
        <section className="container-x py-14">
          <h2 className="h-sec">{servicios.title}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {servicios.items.map((it) => (
              <div key={it.titulo} className="card p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[color:var(--color-navy)]/8 text-[color:var(--color-action-deep)]">
                  <Icon name={it.icono || "box"} size={22} />
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-navy">{it.titulo}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{it.texto}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="container-x pb-14">
        <div className="card relative overflow-hidden p-8 sm:p-10">
          <div aria-hidden className="absolute inset-0 blueprint-dark" />
          <div className="relative">
            <h2 className="h-sec">{t("cargo.howItWorks")}</h2>
            <ol className="mt-6 grid gap-5 sm:grid-cols-3">
              {PASOS.map(([icono, titulo, texto], i) => (
                <li key={titulo} className="flex gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color:var(--color-action)]/10 font-display text-sm font-extrabold text-[color:var(--color-action)]">{i + 1}</span>
                  <div>
                    <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-navy"><Icon name={icono} size={16} /> {t(titulo)}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-500">{t(texto)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-sm text-slate-500">
              {t("cargo.askUs")}{" "}
              <a href={`mailto:${SITE.email}`} className="link-underline font-semibold text-navy">{SITE.email}</a>.
            </p>
          </div>
        </div>
      </section>

      {cierre.visible && (
        <CierreCta
          className="pb-16"
          titulo={cierre.title}
          texto={cierre.subtitle}
          botones={[
            ...(telefono ? [{ titulo: "WhatsApp", href: whatsappMsg, icono: "whatsapp", externo: true }] : []),
            ...cierre.items.map((it) => ({ titulo: it.titulo, href: it.href || "/contacto" })),
          ]}
        />
      )}
    </div>
  );
}
