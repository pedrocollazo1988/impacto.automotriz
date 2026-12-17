import { usd } from "@/lib/dinero";
import Link from "next/link";
import { recortar } from "@/lib/seo";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getVehicle, getVehiclesCached } from "@/lib/despiece";
import Icon from "@/components/brand/Icon";
import VehiclePicker from "@/components/despiece/VehiclePicker";
import { getT } from "@/lib/i18n";
import { nombreProducto, resumenVehiculo, versionVehiculo } from "@/lib/datos-i18n";
import { enContenido } from "@/lib/contenido-en";
import DespieceGeneral, { type PiezaGeneral, type RecorteFotoDatos } from "@/components/despiece/DespieceGeneral";
import { VISTA_GENERAL } from "@/lib/despiece-general";
import DespiecePro, { type PiezaCatalogo } from "@/components/despiece/DespiecePro";
import { FOTOS_DESPIECE, MODULOS_LATERAL } from "@/lib/kvitova-media";
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ vehiculo: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, lang } = await getT();
  const v = await getVehicle((await params).vehiculo);
  if (!v) return {};
  return {
    title: t("parts.vehicleMeta")
      .replace("{brand}", v.brand)
      .replace("{model}", v.model)
      .replace("{version}", versionVehiculo(v, lang)),
    description: recortar(t("parts.vehicleMetaDesc")
      .replace("{brand}", v.brand)
      .replace("{model}", v.model)
      .replace("{summary}", resumenVehiculo(v, lang))),
    alternates: { canonical: `/despiece/${v.slug}` },
  };
}

export default async function VehiculoDespiece({ params }: Props) {
  const { t, lang } = await getT();
  const slug = (await params).vehiculo;
  const v = await getVehicle(slug);
  if (!v) notFound();
  const total = v.diagrams.reduce((s, d) => s + d.pins.length, 0);
  const otros = (await getVehiclesCached()).filter((x) => x.slug !== slug);

  // Vista general: todas las piezas del vehículo sobre un único dibujo. Solo se
  // muestran las que tienen globo en ese dibujo.
  const vista = VISTA_GENERAL[v.slug];
  const piezas: PiezaGeneral[] = vista
    ? v.diagrams.flatMap((d) => d.pins.flatMap((p) => {
        const g = vista.pins[p.product.sku];
        if (!g || !p.product.active) return [];
        const specs = p.product.specs && typeof p.product.specs === "object" && !Array.isArray(p.product.specs)
          ? Object.fromEntries(Object.entries(p.product.specs as Record<string, unknown>).map(([k, x]) => [k, String(x)]))
          : {};
        return [{
          number: g.number, x: g.x, y: g.y, ax: g.ax, ay: g.ay, detalle: g.detalle,
          system: { slug: d.system.slug, name: d.system.name },
          product: {
            id: p.product.id, slug: p.product.slug, sku: p.product.sku, name: p.product.name,
            priceUsd: Number(p.product.priceUsd), stock: p.product.stock, packQty: p.product.packQty,
            image: p.product.images[0] ?? null, specs,
            variants: p.product.variants.map((x) => ({ id: x.id, name: x.name, priceUsd: x.priceUsd ? Number(x.priceUsd) : null, stock: x.stock })),
          },
        }];
      })).sort((a, b) => a.number - b.number)
    : [];

  // Despiece sobre las fotos reales del vehículo, cuando las hay. Cada punto
  // enlaza con su repuesto del catálogo por la referencia.
  const fotos = FOTOS_DESPIECE[v.slug];
  // Los repuestos ocultos en el panel (active=false) siguen en el despiece,
  // pero sin enlace a su ficha: esa página da 404. Se piden por WhatsApp.
  const catalogo: Record<string, PiezaCatalogo> = Object.fromEntries(
    v.diagrams.flatMap((d) => d.pins.map((p) => [p.product.sku, {
      id: p.product.id, slug: p.product.slug, sku: p.product.sku, name: nombreProducto(p.product, lang),
      priceUsd: Number(p.product.priceUsd), stock: p.product.stock, active: p.product.active,
      image: p.product.images[0] ?? null, packQty: p.product.packQty,
      system: { slug: d.system.slug, name: d.system.name },
      variants: p.product.variants.map((x) => ({ id: x.id, name: x.name, priceUsd: x.priceUsd ? Number(x.priceUsd) : null, stock: x.stock })),
    }])),
  );
  // Con fotos reales, el dibujo y las láminas antiguas se retiran: cada pieza
  // del catálogo se ilustra con su trozo de foto.
  const recortes: Record<string, RecorteFotoDatos> = {};
  fotos?.forEach((f) => f.puntos.forEach((p) => {
    if (p.sku && !recortes[p.sku]) recortes[p.sku] = { src: f.src, ancho: f.ancho, alto: f.alto, x: p.x, y: p.y };
  }));

  return (
    <div className="container-x py-8">
      <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="inline-flex min-h-12 items-center hover:text-navy lg:min-h-0">{t("nav.home")}</Link><Icon name="chevronRight" size={12} />
        <Link href="/despiece" className="hover:text-navy">{t("nav.despiece")}</Link><Icon name="chevronRight" size={12} />
        <span className="text-slate-500">{v.brand} {v.model}</span>
      </nav>

      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="eyebrow text-[color:var(--color-action-deep)]">{v.brand}</p>
          <h1 className="mt-1 h-sec">{t("parts.heading").replace("{model}", v.model)}</h1>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.06em] text-slate-500">
            {versionVehiculo(v, lang)}{v.voltage ? ` · ${v.voltage}` : ""}{v.power ? ` · ${v.power}` : ""}{v.payload ? ` · ${v.payload}` : ""}
          </p>
          {fotos
            ? <p className="mt-3 text-sm leading-relaxed text-slate-600">{t("parts.photosText")}</p>
            : v.summary && <p className="mt-3 text-sm leading-relaxed text-slate-600">{resumenVehiculo(v, lang)}</p>}
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <VehiclePicker vehicle={{ slug: v.slug, brand: v.brand, model: v.model, version: versionVehiculo(v, lang) }} />
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500">{t("parts.piecesSystems").replace("{n}", String(total)).replace("{m}", String(v.diagrams.length))}</p>
        </div>
      </header>

      {fotos && (
        <section className="mb-14" aria-labelledby="despiece-fotos">
          <h2 id="despiece-fotos" className="sr-only">{t("parts.photosTitle")}</h2>
          <DespiecePro fotos={fotos} piezas={catalogo} modulos={MODULOS_LATERAL} vehiculo={`${v.brand} ${v.model}`} />
        </section>
      )}

      {vista && piezas.length > 0 && (
        <section className="mb-12" aria-label={t("parts.generalTitle")}>
          <DespieceGeneral vehicleSlug={v.slug} image={vista.image} piezas={piezas} sinDibujo={!!fotos} recortes={recortes} />
        </section>
      )}

      {!fotos && <>
      {vista && piezas.length > 0 && <h2 className="mb-3 font-display text-xl font-extrabold text-navy">{t("parts.sheetsTitle")}</h2>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {v.diagrams.map((d) => {
          const desde = Math.min(...d.pins.map((p) => Number(p.product.priceUsd)));
          const agotadas = d.pins.filter((p) => p.product.stock <= 0).length;
          return (
            <Link key={d.id} href={`/despiece/${v.slug}/${d.system.slug}`} className="adm-panel group flex flex-col transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="relative overflow-hidden border-b border-slate-100 bg-slate-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.image} alt={enContenido(d.title, lang)} className="aspect-[3/2] w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                <span className="absolute left-2 top-2 rounded-md bg-[color:var(--color-navy)]/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  {t("parts.piecesCount").replace("{n}", String(d.pins.length))}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-3">
                <h2 className="flex items-center gap-1.5 font-display text-lg font-extrabold leading-tight text-navy">
                  <Icon name={d.system.icon} size={15} className="text-[color:var(--color-action)]" />
                  {enContenido(d.system.name, lang)}
                </h2>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{enContenido(d.system.blurb || d.notes || "", lang)}</p>
                <div className="mt-auto flex items-center justify-between pt-2 text-[11px]">
                  <span className="font-mono text-slate-500">{t("parts.from")} {usd(desde)} USD</span>
                  <span className="flex items-center gap-1 font-semibold text-[color:var(--color-action-deep)] group-hover:underline">
                    {t("parts.open")} <Icon name="arrowRight" size={12} />
                  </span>
                </div>
                {agotadas > 0 && (
                  <p className="mt-1 text-[10px] font-semibold text-amber-600">{t("parts.outOfStock").replace("{n}", String(agotadas)).replace("{m}", String(d.pins.length))}</p>
                )}
              </div>
            </Link>
          );
        })}
      </div>

      </>}

      {otros.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-display text-lg font-extrabold text-navy">{t("parts.otherVehicles")}</h2>
          <div className="flex flex-wrap gap-2">
            {otros.map((o) => (
              <Link key={o.id} href={`/despiece/${o.slug}`} className="chip">{o.brand} {o.model} · {versionVehiculo(o, lang)}</Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
