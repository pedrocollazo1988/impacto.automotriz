import TituloEnfasis from "@/components/site/TituloEnfasis";
import Icon from "@/components/brand/Icon";
import { metaPagina } from "@/lib/seo";
import { leerSeccion } from "@/lib/contenido-server";
import { SITE, SUCURSAL, telefono, waHref } from "@/lib/site";
import { getT } from "@/lib/i18n";
import { getUbicacionTienda } from "@/lib/ubicacion-server";
import { abiertoAhora } from "@/lib/ubicacion";

export async function generateMetadata() {
  const [{ t }, tienda] = await Promise.all([getT(), getUbicacionTienda()]);
  return metaPagina({ ruta: "/contacto", titulo: t("contact.metaTitle"), descripcion: t("seo.contact").replace("{phone}", telefono).replace("{email}", SITE.email).replace("{address}", tienda.direccion) });
}

export default async function Contacto() {
  const { t, lang } = await getT();
  const tienda = await getUbicacionTienda(lang === "en" ? "en" : "es");
  const abierto = abiertoAhora();
  // Los datos bancarios siguen en variables de entorno: son configuración
  // sensible y no deben acabar en un campo de texto editable.
  const bank = process.env.BANK_INSTRUCTIONS;
  const [datos, mapa] = await Promise.all([leerSeccion("contacto-datos"), leerSeccion("contacto-mapa")]);

  return (
    <div className="pagina-contacto">
      <section className="relative overflow-hidden bg-[color:var(--color-navy-deep)] text-white">
        <div aria-hidden className="absolute inset-0 blueprint opacity-60" />
        <div className="container-x relative py-14">
          <span className="eyebrow eyebrow-light">{datos.eyebrow}</span>
          <h1 className="mt-2 h-page"><TituloEnfasis texto={datos.title} /></h1>
          <p className="mt-3 max-w-2xl text-white/75">{datos.subtitle}</p>
        </div>
      </section>
      <section className="container-x py-10">
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Un solo número para llamar y para WhatsApp: una tarjeta, dos acciones. */}
            <div className="card p-5">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[color:var(--color-navy)]/8 text-[color:var(--color-action-deep)]"><Icon name="phone" size={22} /></span>
              <h2 className="mt-3 font-display text-sm font-bold text-navy">{t("contact.phoneTitle")}</h2>
              <p className="mt-1 text-sm font-semibold text-slate-700">{telefono}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <a href={`tel:${telefono.replace(/\s/g, "")}`} className="font-semibold text-[color:var(--color-action-deep)] link-underline">{t("contact.call")}</a>
                <a href={waHref()} target="_blank" rel="noopener" className="font-semibold text-[color:var(--color-action-deep)] link-underline">WhatsApp</a>
              </div>
            </div>
            {/* Dirección y horario salen junto al mapa, y el teléfono en la tarjeta
                de arriba: si el panel los trae como tarjetas, no se repiten. */}
            {datos.visible && datos.items.filter((it) => !["pin", "clock", "phone", "whatsapp"].includes(it.icono ?? "")).map((it) => (
              <div key={it.titulo} className="card p-5">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[color:var(--color-navy)]/8 text-[color:var(--color-action-deep)]"><Icon name={it.icono || "info"} size={22} /></span>
                <h2 className="mt-3 font-display text-sm font-bold text-navy">{it.titulo}</h2>
                {it.href
                  ? <a href={it.href} target="_blank" rel="noopener" className="mt-1 block text-sm text-slate-600 link-underline">{it.texto}</a>
                  : <p className="mt-1 text-sm text-slate-600">{it.texto}</p>}
              </div>
            ))}
          </div>
          <div className="card flex flex-col p-6">
            <h2 className="font-display text-lg font-bold text-navy">{t("contact.pickupTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{t("contact.pickupText")}</p>
            {bank && <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm"><p className="font-semibold text-navy">{t("contact.bankTitle")}</p><p className="mt-1 text-slate-600">{bank}</p></div>}
            <div className="mt-auto pt-5"><a href="#tienda" className="btn btn-ghost w-full"><Icon name="pin" size={18} /> {t("contact.seeStore")}</a></div>
          </div>
        </div>
      </section>

      {/* Tienda física: el mapa a lo ancho, con la dirección y la ruta al lado.
          Es lo que más se busca en esta página, así que no va en un recuadro pequeño. */}
      <section id="tienda" aria-labelledby="tienda-titulo" className="container-x pb-12">
        <div className="mapa-tienda grid overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="relative min-h-[18rem] bg-slate-100 sm:min-h-[22rem] lg:min-h-[26rem]">
            <iframe
              title={t("contact.mapTitle")}
              src={tienda.mapaSrc}
              className="absolute inset-0 h-full w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
          <div className="flex flex-col gap-5 border-t border-slate-200 p-6 sm:p-8 lg:border-l lg:border-t-0">
            <div>
              <span className="eyebrow">{t("contact.visitEyebrow")}</span>
              <h2 id="tienda-titulo" className="mt-1.5 font-display text-2xl font-extrabold text-navy">{mapa.title || t("contact.storeFallback")}</h2>
              <p className="mt-1 text-sm font-semibold text-slate-700">{SUCURSAL.nombre}</p>
            </div>
            <address className="flex gap-3 not-italic">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[color:var(--color-navy)]/8 text-[color:var(--color-action-deep)]"><Icon name="pin" size={18} /></span>
              <span className="text-[15px] leading-relaxed text-slate-700">{tienda.direccion}</span>
            </address>
            <div className="flex gap-3">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[color:var(--color-navy)]/8 text-[color:var(--color-action-deep)]"><Icon name="phone" size={18} /></span>
              <div className="text-[15px] leading-relaxed text-slate-700">
                <p className="text-sm font-semibold">{t("contact.storePhones")}</p>
                <p className="flex flex-wrap gap-x-3">
                  {SUCURSAL.telefonos.map((tel) => (
                    <a key={tel} href={`tel:${tel.replace(/\s/g, "")}`} className="link-underline">{tel}</a>
                  ))}
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[color:var(--color-navy)]/8 text-[color:var(--color-action-deep)]"><Icon name="clock" size={18} /></span>
              <div className="text-[15px] leading-relaxed text-slate-700">
                <p className={`estado-tienda inline-flex items-center gap-2 text-sm font-semibold ${abierto ? "is-open" : "is-closed"}`}>
                  <span aria-hidden className="h-2 w-2 rounded-full bg-current" />
                  {abierto ? t("contact.openNow") : t("contact.closedNow")}
                </p>
                <p className="mt-0.5">{lang === "en" ? SITE.horarioEn : SITE.horario}</p>
              </div>
            </div>
            <div className="mt-auto grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <a href={tienda.comoLlegar} target="_blank" rel="noopener" className="btn btn-primary w-full"><Icon name="send" size={17} /> {t("contact.directions")}</a>
              <a href={tienda.verMapa} target="_blank" rel="noopener" className="btn btn-ghost w-full"><Icon name="globe" size={17} /> {t("contact.openMap")}</a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
