import Link from "next/link";
import type { Metadata } from "next";
import Icon from "@/components/brand/Icon";
import MapaConsentido from "@/components/site/MapaConsentido";
import ZonaCambiar from "@/components/zona/ZonaCambiar";
import { getT } from "@/lib/i18n";
import { jsonLd, metaPagina, urlAbsoluta } from "@/lib/seo";
import { getTiendasActivas, getZona } from "@/lib/tiendas-server";
import { ubicacion } from "@/lib/ubicacion";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";
type SP = Promise<Record<string, string | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const { t } = await getT();
  const meta = metaPagina({ ruta: "/tiendas", titulo: t("stores.title"), descripcion: t("stores.seo") });
  return (await searchParams).provincia ? { ...meta, robots: { index: false, follow: true } } : meta;
}

// Nuestras tiendas: dirección, mapa, horario y contactos de cada sucursal,
// agrupadas por provincia y con las de la zona del cliente primero.
export default async function Tiendas({ searchParams }: { searchParams: SP }) {
  const s = await searchParams;
  const [{ t, lang }, tiendas, zona] = await Promise.all([getT(), getTiendasActivas().catch(() => []), getZona()]);
  const provincias = [...new Map(tiendas.map((x) => [x.provinceId, x.provinceName])).entries()];
  const provSel = Number(s.provincia) || null;
  const cercanas = new Set(zona?.tiendas.map((x) => x.id) ?? []);
  const visibles = tiendas
    .filter((x) => !provSel || x.provinceId === provSel)
    .sort((a, b) => Number(cercanas.has(b.id)) - Number(cercanas.has(a.id)));
  const datos = {
    "@context": "https://schema.org",
    "@graph": tiendas.map((x) => ({
      "@type": "AutoPartsStore", "@id": urlAbsoluta(`/tiendas#${x.slug}`), name: `${SITE.nombre} · ${x.name}`,
      parentOrganization: { "@id": urlAbsoluta("/#tienda") },
      address: { "@type": "PostalAddress", streetAddress: x.address, addressLocality: x.municipalityName, addressRegion: x.provinceName, addressCountry: "CU" },
      ...(x.lat != null && x.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: x.lat, longitude: x.lng } } : {}),
      ...(x.phone ? { telephone: x.phone } : {}), ...(x.email ? { email: x.email } : {}),
    })),
  };

  return (
    <div className="container-x min-h-svh py-8">
      {tiendas.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(datos) }} />}
      <nav className="mb-2 flex items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="inline-flex min-h-12 items-center hover:text-navy lg:min-h-0">{t("nav.home")}</Link><Icon name="chevronRight" size={12} /><span>{t("stores.title")}</span>
      </nav>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="eyebrow">{t("stores.eyebrow")}</span>
          <h1 className="h-sec">{t("stores.title")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">{t("stores.intro")}</p>
        </div>
        {tiendas.length > 0 && <ZonaCambiar className="btn btn-primary" />}
      </div>

      {provincias.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2" role="list" aria-label={t("zona.province")}>
          <Link role="listitem" href="/tiendas" className={`chip min-h-12 lg:min-h-0 ${!provSel ? "chip-active" : ""}`}>{t("stores.allProvinces")}</Link>
          {provincias.map(([id, nombre]) => (
            <Link role="listitem" key={id} href={`/tiendas?provincia=${id}`} className={`chip min-h-12 lg:min-h-0 ${provSel === id ? "chip-active" : ""}`}>{nombre}</Link>
          ))}
        </div>
      )}

      {visibles.length === 0 ? (
        <div className="card grid place-items-center p-12 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Icon name="pin" size={26} /></span>
          <h2 className="mt-4 font-display text-lg font-bold text-navy">{t("stores.empty")}</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">{t("stores.emptyHint")}</p>
          <Link href="/contacto" className="btn btn-primary mt-4">{t("nav.contacto")}</Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibles.map((x) => {
            const mapa = ubicacion(x.address, x.lat != null && x.lng != null ? `${x.lat},${x.lng}` : null, lang);
            const cercana = cercanas.has(x.id);
            const horario = lang === "en" ? x.hoursEn || x.hours : x.hours;
            return (
              <article key={x.id} id={x.slug} className="tienda-card scroll-mt-28" data-cercana={cercana}>
                <div className="tienda-mapa">
                  <MapaConsentido titulo={t("stores.mapOf").replace("{tienda}", x.name)} src={mapa.mapaSrc} enlace={mapa.verMapa} />
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {cercana && <span className="rounded-full bg-[color:var(--color-emphasis)] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#061a3d]">{t("stores.yourZone")}</span>}
                      {x.isMain && <span className="rounded-full bg-[color:var(--color-navy)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">{t("stores.main")}</span>}
                      {x.pickup && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">{t("stores.pickup")}</span>}
                    </div>
                    <h2 className="mt-2 font-display text-lg font-extrabold text-navy">{x.name}</h2>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{x.municipalityName}, {x.provinceName}</p>
                  </div>
                  <ul className="space-y-2 text-sm text-slate-600">
                    <li className="flex gap-2"><Icon name="pin" size={16} className="mt-0.5 shrink-0 text-[color:var(--color-emphasis)]" /><span>{x.address}{x.reference && <span className="block text-xs text-slate-500">{x.reference}</span>}</span></li>
                    {horario && <li className="flex gap-2"><Icon name="clock" size={16} className="mt-0.5 shrink-0 text-slate-400" /><span>{horario}</span></li>}
                    {[x.phone, x.phone2].filter(Boolean).map((tel) => (
                      <li key={tel} className="flex gap-2"><Icon name="phone" size={16} className="mt-0.5 shrink-0 text-slate-400" /><a className="hover:text-navy hover:underline" href={`tel:${tel!.replace(/[^\d+]/g, "")}`}>{tel}</a></li>
                    ))}
                    {x.email && <li className="flex gap-2"><Icon name="mail" size={16} className="mt-0.5 shrink-0 text-slate-400" /><a className="break-all hover:text-navy hover:underline" href={`mailto:${x.email}`}>{x.email}</a></li>}
                  </ul>
                  <div className="mt-auto flex flex-wrap gap-2 pt-1">
                    <a href={mapa.comoLlegar} target="_blank" rel="noopener" className="btn btn-primary btn-sm min-h-11"><Icon name="arrowRight" size={14} /> {t("stores.directions")}</a>
                    {x.whatsapp && <a href={`https://wa.me/${x.whatsapp}?text=${encodeURIComponent(t("stores.waText").replace("{tienda}", x.name))}`} target="_blank" rel="noopener" className="btn btn-ghost btn-sm min-h-11 !text-emerald-700"><Icon name="whatsapp" size={14} /> WhatsApp</a>}
                    <Link href={`/catalogo?tienda=${x.slug}`} className="btn btn-ghost btn-sm min-h-11"><Icon name="grid" size={14} /> {t("stores.seeStock")}</Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
