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
  return metaPagina({ ruta: "/renta", titulo: t("rent.metaTitle"), descripcion: t("seo.rent") });
}

export default async function Renta() {
  const { t } = await getT();
  const whatsappMsg = waHref(t("rent.whatsappMessage"));
  const [hero, modalidades, cierre] = await Promise.all([
    leerSeccion("renta-hero"),
    leerSeccion("renta-modalidades"),
    leerSeccion("renta-cta"),
  ]);

  return (
    <div>
      <section className="relative overflow-hidden bg-[color:var(--color-navy-deep)] text-white">
        <div aria-hidden className="absolute inset-0 blueprint opacity-60" />
        <div className="container-x relative py-16">
          <span className="eyebrow eyebrow-light">{hero.eyebrow}</span>
          <h1 className="mt-2 max-w-3xl h-page"><TituloEnfasis texto={hero.title} /></h1>
          <p className="mt-4 max-w-2xl text-lg text-white/75">{hero.subtitle}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/contacto" className="btn btn-emphasis">{t("rent.quote")}</Link>
            {hero.items.map((it) => (
              <Link key={it.titulo} href={it.href || "/contacto"} className="btn btn-outline-light"><Icon name={it.icono || "arrowRight"} size={18} /> {it.titulo}</Link>
            ))}
            {telefono && <a href={whatsappMsg} target="_blank" rel="noopener" className="btn btn-outline-light"><Icon name="whatsapp" size={18} /> {t("rent.whatsappCta")}</a>}
          </div>
        </div>
      </section>

      {modalidades.visible && (
        <section className="container-x py-14">
          <h2 className="h-sec">{modalidades.title}</h2>
          {modalidades.subtitle && <p className="mt-2 max-w-2xl text-sm text-slate-500">{modalidades.subtitle}</p>}
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {modalidades.items.map((plan) => {
              const [plazo, ...puntos] = (plan.texto || "").split("\n");
              return (
                <div key={plan.titulo} className="card flex flex-col p-6">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-[color:var(--color-navy)]/8 text-[color:var(--color-action-deep)]"><Icon name={plan.icono || "truck"} size={22} /></span>
                  <h3 className="mt-4 font-display text-lg font-bold text-navy">{plan.titulo}</h3>
                  {plazo && <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500">{plazo}</p>}
                  <ul className="mt-4 space-y-2 text-sm text-slate-600">
                    {puntos.map((p) => (
                      <li key={p} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-[color:var(--color-ok)]" />{p}</li>
                    ))}
                  </ul>
                  <Link href={plan.href || "/contacto"} className="btn btn-ghost mt-6 w-full">{t("rent.requestInfo")}</Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {cierre.visible && (
        <CierreCta
          className="pb-16"
          titulo={cierre.title}
          texto={<>{cierre.subtitle} {t("rent.writeUs")}{" "}<a href={`mailto:${SITE.email}`} className="link-underline font-semibold text-white">{SITE.email}</a>.</>}
          botones={cierre.items.map((it) => ({ titulo: it.titulo, href: it.href || "/contacto" }))}
        />
      )}
    </div>
  );
}
