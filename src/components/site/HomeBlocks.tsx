import { usd } from "@/lib/dinero";
import Image from "@/components/Foto"; // next/image con URLs cortas
import Link from "next/link";
import Icon from "@/components/brand/Icon";
import ProductCard, { type CardProduct } from "@/components/ProductCard";
import Rail from "@/components/site/Rail";
import { getT } from "@/lib/i18n";
import { nombreMarca, nombreProducto } from "@/lib/datos-i18n";

/* Bloques de la portada con la estructura de las tiendas de repuestos de
   referencia: títulos grandes en mayúsculas, fotos a sangre con un velo oscuro
   para el texto y botones en píldora. Todo se pinta en el servidor; solo las
   flechas de las tiras (Rail) se hidratan. */

export type Tile = { slug: string; nombre: string; texto: string; img: string | null; total: number; etiqueta?: string };

const svg = (src: string) => src.endsWith(".svg");

/** Banda oscura con una tarjeta alta por categoría: foto, nombre y botón. */
export async function CategoryTiles({ title, subtitle, items }: { title: string; subtitle?: string; items: Tile[] }) {
  const { t } = await getT();
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="bloque-categorias" className="bg-[color:var(--color-navy-deep)] py-10 text-white sm:py-14">
      <div className="container-x">
        <Rail
          oscuro
          heading={
            <>
              <h2 id="bloque-categorias" className="h-sec !text-white">{title}</h2>
              {subtitle && <p className="mt-2 max-w-2xl text-sm text-white/70 sm:text-base">{subtitle}</p>}
            </>
          }
        >
          {items.map((c, i) => (
            <Link key={c.slug} href={`/catalogo?categoria=${c.slug}`}
              className="cat-tile group relative flex aspect-[3/4] w-[72%] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-2xl bg-[color:var(--color-navy)] p-5 sm:w-[42%] lg:w-[23.5%]">
              {c.img && (
                <Image src={c.img} alt="" fill sizes="(max-width:640px) 72vw, (max-width:1024px) 42vw, 280px"
                  className="object-cover transition-transform duration-700 group-hover:scale-105" unoptimized={svg(c.img)} />
              )}
              <span aria-hidden className="cat-tile-velo absolute inset-0" />
              {c.etiqueta && (
                <span className="tag-save absolute left-4 top-4">{c.etiqueta}</span>
              )}
              {c.total > 0 && <span className="cat-tile-num relative">{c.total} {t("home.products")}</span>}
              <span className="relative font-display text-2xl font-extrabold uppercase leading-[1.05] sm:text-[1.7rem]">{c.nombre}</span>
              {c.texto && <span className="relative mt-2 line-clamp-3 text-sm text-white/80">{c.texto}</span>}
              <span className={`btn relative mt-4 self-start !px-4 !py-2.5 !text-xs ${i === 0 ? "btn-emphasis" : "btn-outline-light"}`}>
                {t("home.exploreCat")} <Icon name="chevronRight" size={14} />
              </span>
            </Link>
          ))}
        </Rail>
      </div>
    </section>
  );
}

/** Fila de categoría: tarjeta alta con foto a la izquierda y la tira de productos. */
export async function CategoryRow({ tile, items }: { tile: Tile; items: CardProduct[] }) {
  const { t } = await getT();
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={`fila-${tile.slug}`} className="container-x mt-12 sm:mt-16">
      <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-6">
        <Link href={`/catalogo?categoria=${tile.slug}`}
          className="group relative flex min-h-[11rem] flex-col justify-end overflow-hidden rounded-2xl bg-[color:var(--color-navy)] p-5 text-white lg:min-h-0">
          {tile.img && (
            <Image src={tile.img} alt="" fill sizes="(max-width:1024px) 100vw, 272px"
              className="object-cover transition-transform duration-700 group-hover:scale-105" unoptimized={svg(tile.img)} />
          )}
          <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#061a3d] via-[#061a3d]/60 to-[#061a3d]/15 lg:bg-gradient-to-b" />
          <span className="relative lg:mb-auto">
            <span id={`fila-${tile.slug}`} className="block font-display text-[1.7rem] font-extrabold uppercase leading-[1.02] sm:text-3xl">{tile.nombre}</span>
            {tile.texto && <span className="mt-2 block max-w-sm text-sm text-white/80 line-clamp-3">{tile.texto}</span>}
            <span className="mt-1 block text-xs font-semibold uppercase tracking-wide text-white/60">{tile.total} {t("home.products")}</span>
          </span>
          <span className="btn btn-emphasis relative mt-4 self-start !px-4 !py-2.5 !text-xs lg:mt-6">
            {t("home.seeAll")} <Icon name="chevronRight" size={14} />
          </span>
        </Link>
        <Rail flechasAbajo className="min-w-0">
          {items.map((p) => (
            <div key={p.slug} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23.5%]">
              <ProductCard p={p} />
            </div>
          ))}
          {/* Con menos de cuatro productos la fila dejaba un hueco a la derecha:
              lo ocupa una casilla que lleva a la categoría entera. */}
          {items.length < 4 && (
            <Link href={`/catalogo?categoria=${tile.slug}`}
              className="fila-mas group w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[23.5%]">
              <span className="fila-mas-icono"><Icon name="grid" size={20} /></span>
              <span className="mt-4 font-display text-lg font-extrabold leading-tight text-navy">
                {t("home.rowAll").replace("{n}", String(tile.total)).replace("{cat}", tile.nombre)}
              </span>
              <span className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-[color:var(--color-emphasis-ink)]">
                {t("home.exploreCat")} <Icon name="chevronRight" size={14} />
              </span>
            </Link>
          )}
        </Rail>
      </div>
    </section>
  );
}

/** Tira de productos con título grande (ofertas, novedades…). */
export async function ProductRail({ title, subtitle, href, items }: { title: string; subtitle?: string; href: string; items: CardProduct[] }) {
  const { t } = await getT();
  if (items.length === 0) return null;
  return (
    <section className="container-x mt-12 sm:mt-16">
      <Rail heading={
        <>
          <h2 className="h-sec">{title}</h2>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
            {subtitle && <span>{subtitle}</span>}
            <Link href={href} className="inline-flex items-center gap-1 font-bold uppercase tracking-wide text-[color:var(--color-emphasis-ink)] hover:text-navy">
              {t("home.seeAll")} <Icon name="chevronRight" size={14} />
            </Link>
          </p>
        </>
      }>
        {items.map((p) => (
          <div key={p.slug} className="w-[46%] shrink-0 snap-start sm:w-[31%] lg:w-[19%]">
            <ProductCard p={p} />
          </div>
        ))}
      </Rail>
    </section>
  );
}

/** Lista compacta: foto pequeña a la izquierda, marca, nombre y precio. */
export async function CompactList({ title, href, items }: { title: string; href: string; items: (CardProduct & { id?: number })[] }) {
  const { t, lang } = await getT();
  if (items.length === 0) return null;
  return (
    <section className="container-x mt-12 sm:mt-16">
      <div className="flex items-end justify-between gap-4">
        <h2 className="h-sec">{title}</h2>
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-bold uppercase tracking-wide text-[color:var(--color-emphasis-ink)] hover:text-navy">
          {t("home.seeAll")} <Icon name="chevronRight" size={14} />
        </Link>
      </div>
      <ul className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((p) => {
          const precio = Number(p.priceUsd);
          const antes = Number(p.compareAtUsd) || 0;
          const rebaja = antes > precio;
          const img = p.images[0] ?? "/placeholder.svg";
          const nombre = nombreProducto(p, lang);
          return (
            <li key={p.slug}>
              <Link href={`/producto/${p.slug}`} className="group flex items-center gap-3.5">
                <span className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[color:var(--color-canvas)]">
                  <Image src={img} alt="" fill sizes="96px" className="object-cover transition-transform duration-500 group-hover:scale-105" unoptimized={svg(img)} />
                </span>
                <span className="min-w-0">
                  {rebaja && <span className="tag-save mb-1.5">{t("card.save").replace("{n}", usd((antes - precio)))}</span>}
                  {p.brand && <span className="block truncate text-[11px] font-bold uppercase tracking-wide text-slate-500">{nombreMarca(p.brand, lang)}</span>}
                  <span className="line-clamp-2 text-sm leading-snug text-slate-800 group-hover:text-[color:var(--color-action)]">{nombre}</span>
                  {rebaja && <s className="mt-1 block text-xs text-slate-500">{usd(antes)}</s>}
                  <span className={`block font-display text-xl font-extrabold leading-tight ${rebaja ? "text-[color:var(--color-emphasis-ink)]" : "text-navy"}`}>{usd(precio)} <span className="text-[11px] font-bold text-slate-500">USD</span></span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Texto del botón de cada servicio según adónde lleva: «Comprar ahora» solo
 *  donde de verdad se compra; en el resto, lo que pasa al pulsarlo. */
function accionServicio(href: string) {
  if (href.startsWith("/despiece")) return "home.svcParts";
  if (href.startsWith("/marcas-y-modelos")) return "home.svcBrands";
  if (href.startsWith("/catalogo") || href.startsWith("/ofertas") || href.startsWith("/producto")) return "home.shopNow";
  return "home.svcMore";
}

/** Mosaico de servicios: una pieza grande y varias pequeñas, con foto. */
export async function ServiceBento({ items }: { items: { titulo: string; texto: string; href: string; img: string | null; icono: string }[] }) {
  const { t } = await getT();
  if (items.length === 0) return null;
  const lista = items.slice(0, 5);
  // A la derecha de la pieza grande caben cuatro casillas (2 × 2). Si hay menos
  // piezas pequeñas, las de la última columna crecen a dos filas para no dejar
  // huecos: con tres, la segunda ocupa la columna entera; con dos, ambas.
  const pequenas = lista.length - 1;
  const alto = new Set<number>(pequenas === 3 ? [2] : pequenas === 2 ? [1, 2] : pequenas === 1 ? [1] : []);
  return (
    <section className="container-x mt-12 sm:mt-16">
      <div className={`grid gap-4 sm:grid-cols-2 lg:grid-rows-2 ${pequenas === 1 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
        {lista.map((it, i) => (
          <Link key={it.href + it.titulo} href={it.href}
            className={`group relative flex min-h-[15rem] flex-col justify-end overflow-hidden rounded-2xl bg-[color:var(--color-navy)] p-5 text-white sm:p-6 ${i === 0 ? "sm:col-span-2 lg:row-span-2 lg:min-h-[30rem]" : ""} ${alto.has(i) ? "lg:row-span-2" : ""}`}>
            {it.img && (
              <Image src={it.img} alt="" fill sizes={i === 0 ? "(max-width:1024px) 100vw, 50vw" : "(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw"}
                className="object-cover transition-transform duration-700 group-hover:scale-105" unoptimized={svg(it.img)} />
            )}
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#061a3d] via-[#061a3d]/55 to-[#061a3d]/20" />
            <span className="relative grid h-10 w-10 place-items-center rounded-full bg-white/15 backdrop-blur-sm"><Icon name={it.icono} size={19} /></span>
            <span className={`relative mt-3 font-display font-extrabold uppercase leading-[1.05] ${i === 0 ? "text-3xl sm:text-4xl" : "text-xl sm:text-2xl"}`}>{it.titulo}</span>
            {it.texto && <span className="relative mt-2 max-w-md text-sm text-white/80">{it.texto}</span>}
            <span className={`btn relative mt-4 self-start !px-4 !py-2.5 !text-xs ${i === 0 ? "btn-emphasis" : "btn-outline-light"}`}>
              {t(accionServicio(it.href))} <Icon name="chevronRight" size={14} />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Franja gris "Compra por marca": nombres grandes, sin marquesina. */
export async function BrandBand({ title, brands }: { title: string; brands: { slug: string; nombre: string }[] }) {
  if (brands.length === 0) return null;
  return (
    <section className="mt-12 border-y border-slate-200 bg-white py-12 sm:mt-16 sm:py-14">
      <div className="container-x">
        <h2 className="h-sec">{title}</h2>
        <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
          {brands.slice(0, 12).map((b) => (
            <li key={b.slug}>
              <Link href={`/catalogo?marca=${b.slug}`}
                className="flex h-14 items-center justify-center rounded-lg font-display text-lg font-extrabold uppercase tracking-tight text-slate-500 transition hover:bg-white hover:text-navy sm:text-xl">
                {b.nombre}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export type PromoOferta = { total: number; maxDescuento: number; img: string | null; nombre: string };
export type PromoDespiece = { href: string; img: string; puntos: { x: number; y: number }[] };

/** Dos banners de promoción bajo las categorías: las ofertas (con el descuento
 *  real más alto del catálogo) y el despiece del Kvitova, con sus puntos
 *  latiendo sobre la foto para que se entienda que se puede tocar. */
export async function PromoBanners({ oferta, despiece }: { oferta: PromoOferta | null; despiece: PromoDespiece | null }) {
  const { t } = await getT();
  if (!oferta && !despiece) return null;
  return (
    <section aria-label={t("promo.label")} className="container-x mt-12 sm:mt-16">
      <div className={`grid gap-5 ${oferta && despiece ? "lg:grid-cols-2" : ""}`}>
        {oferta && (
          <Link href="/ofertas" className="promo promo-oferta group">
            <div className="promo-texto">
              <span className="promo-chip"><Icon name="tag" size={13} /> {t("promo.offersChip")}</span>
              <p className="promo-titulo">
                {oferta.maxDescuento >= 5 ? t("promo.offersUpTo").replace("{n}", String(oferta.maxDescuento)) : t("promo.offersTitle")}
              </p>
              <p className="promo-sub">{t("promo.offersText").replace("{n}", String(oferta.total))}</p>
              <span className="btn promo-btn">{t("promo.offersCta")} <Icon name="chevronRight" size={15} /></span>
            </div>
            {oferta.img && (
              <div className="promo-foto promo-foto-circulo" aria-hidden>
                <Image src={oferta.img} alt="" fill sizes="(max-width:1024px) 40vw, 220px" className="object-cover" unoptimized={svg(oferta.img)} />
              </div>
            )}
          </Link>
        )}
        {despiece && (
          <Link href={despiece.href} className="promo promo-despiece group">
            <div className="promo-texto">
              <span className="promo-chip"><Icon name="wrench" size={13} /> {t("promo.partsChip")}</span>
              <p className="promo-titulo">{t("promo.partsTitle")}</p>
              <p className="promo-sub">{t("promo.partsText")}</p>
              <span className="btn btn-emphasis promo-btn">{t("promo.partsCta")} <Icon name="chevronRight" size={15} /></span>
            </div>
            <div className="promo-foto promo-foto-lamina" aria-hidden>
              <Image src={despiece.img} alt="" fill sizes="(max-width:1024px) 50vw, 300px" className="object-contain" />
              {despiece.puntos.map((p, i) => (
                <span key={i} className="promo-punto" style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${i * 0.45}s` }} />
              ))}
            </div>
          </Link>
        )}
      </div>
    </section>
  );
}
