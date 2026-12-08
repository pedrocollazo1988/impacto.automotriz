import Link from "next/link";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { getBrandsCached, getCategoriesCached } from "@/lib/catalog";
import ProductCard from "@/components/ProductCard";
import Icon from "@/components/brand/Icon";
import VehicleFinder from "@/components/site/VehicleFinder";
import SectionHead from "@/components/site/SectionHead";
import PasosCompra from "@/components/site/PasosCompra";
import StoreBars from "@/components/site/StoreBars";
import WeekVideo from "@/components/site/WeekVideo";
import FeaturedSlider, { type Slide } from "@/components/site/FeaturedSlider";
import TopCategories, { type CategoriaTop } from "@/components/site/TopCategories";
import ProductPanel from "@/components/site/ProductPanel";
import { skusConGiro } from "@/lib/photo360";
import { leerSeccion } from "@/lib/contenido-server";
import { getT } from "@/lib/i18n";
import { descripcionCategoria, descripcionProducto, nombreCategoria, nombreMarca, nombreProducto } from "@/lib/datos-i18n";
export const dynamic = "force-dynamic";

const CAT_ICON: Record<string, string> = { frenos: "gauge", "sistema-electrico": "bolt", electrico: "bolt", suspension: "layers", "triciclos-electricos": "battery", motor: "wrench", accesorios: "box" };

export default async function Home() {
  const { t, lang } = await getT();
  const hayGiro = skusConGiro().length > 0;
  const [valor, confianza, accesos, hero, catHead, destHead, ofertasHead, novHead, marcasHead, pasos, cierre] = await Promise.all([
    leerSeccion("portada-valor"),
    leerSeccion("portada-confianza"),
    leerSeccion("portada-accesos"),
    leerSeccion("portada-hero"),
    leerSeccion("portada-categorias"),
    leerSeccion("portada-destacados"),
    leerSeccion("portada-ofertas"),
    leerSeccion("portada-novedades"),
    leerSeccion("portada-marcas"),
    leerSeccion("portada-pasos"),
    leerSeccion("portada-cta"),
  ]);
  const [todos, offers, categories, brands, total] = await Promise.all([
    prisma.product.findMany({ where: { active: true }, orderBy: { id: "desc" }, include: { brand: true, category: { select: { slug: true, name: true, nameEn: true } } } }),
    prisma.product.findMany({ where: { active: true, compareAtUsd: { not: null } }, take: 4, orderBy: { id: "desc" }, include: { brand: true, category: { select: { slug: true, name: true, nameEn: true } } } }),
    getCategoriesCached(),
    getBrandsCached(12),
    prisma.product.count({ where: { active: true } }),
  ]);

  const featured = todos.filter((p) => p.featured).slice(0, 8);
  const latest = [...todos].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 8);

  // Filas por departamento, como las secciones de la tienda de MCV: cada una
  // con su encabezado y una tira de productos, de la categoría con más stock.
  const departamentos = categories
    .map((c) => ({ ...c, items: todos.filter((p) => p.category?.slug === c.slug).slice(0, 8) }))
    .filter((c) => c.items.length >= 2)
    .sort((a, b) => b.items.length - a.items.length)
    .slice(0, 4);
  const marquee = brands.length >= 4 ? brands : [...brands, ...brands];
  const heroLineas = hero.title.split("\n");
  const heroCtas = hero.items.filter((i) => i.href);
  const heroCifras = hero.items.filter((i) => !i.href);
  const heroEyebrow = hero.eyebrow.replace("{total}", String(total));

  // El producto de la semana lo marca el panel; si nadie lo marcó, se enseña el
  // último que tenga vídeo, que es el que puede lucirlo a la derecha.
  const semana = todos.find((p) => p.weekProduct && p.images[0])
    ?? [...todos].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).find((p) => p.videos.length > 0 && p.images[0]);
  const videoSemana = semana?.videos?.[0];

  // Carrusel de destacados: una diapositiva por categoría con fotos. Primero los
  // productos marcados como destacados en el panel y, si faltan, los más
  // recientes de esa categoría, para que cada diapositiva tenga su vitrina.
  const conFoto = todos.filter((p) => p.images[0]);
  const slides: Slide[] = categories
    .map((c) => {
      const deCat = conFoto.filter((p) => p.category?.slug === c.slug);
      const orden = [...deCat.filter((p) => p.featured), ...deCat.filter((p) => !p.featured)].slice(0, 3);
      return {
        slug: c.slug,
        nombre: nombreCategoria(c, lang),
        descripcion: descripcionCategoria(c, lang) ?? "",
        total: c._count.products,
        icono: c.icon || CAT_ICON[c.slug] || "box",
        destacados: deCat.filter((p) => p.featured).length,
        productos: orden.map((p) => ({
          slug: p.slug, nombre: nombreProducto(p, lang), precio: Number(p.priceUsd),
          antes: p.compareAtUsd ? Number(p.compareAtUsd) : null, img: p.images[0],
        })),
      };
    })
    .filter((s) => s.productos.length > 0)
    .sort((a, b) => b.destacados - a.destacados)
    .slice(0, 6)
    .map(({ destacados: _d, ...s }) => s);

  // Círculos de "Categorías principales": la foto de un producto de cada una.
  const topCategorias: CategoriaTop[] = categories.map((c) => {
    const foto = conFoto.find((p) => p.category?.slug === c.slug && p.featured) ?? conFoto.find((p) => p.category?.slug === c.slug);
    return { slug: c.slug, nombre: nombreCategoria(c, lang), total: c._count.products, img: foto?.images[0] ?? null, icono: c.icon || CAT_ICON[c.slug] || "box" };
  });

  return (
    <div className="pb-4">
      <StoreBars />

      {/* ── Hero ── */}
      <section className="relative overflow-hidden bg-[color:var(--color-navy-deep)] text-white">
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[color:var(--color-navy-deep)] via-[color:var(--color-navy-deep)]/90 to-[color:var(--color-navy-deep)]/55" />
        <div className="absolute inset-0 blueprint opacity-40" aria-hidden />
        <div className={`container-x relative grid items-center gap-8 pt-10 sm:pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:pt-14 ${catHead.visible && topCategorias.length > 0 ? "pb-24 sm:pb-28" : "pb-12 lg:pb-16"}`}>
          <div className="animate-fade-up">
            <span className="eyebrow eyebrow-light">{heroEyebrow}</span>
            <h1 className="mt-4 font-display text-[2.1rem] font-extrabold leading-[1.05] sm:text-5xl lg:text-[3.4rem]">
              {heroLineas.map((linea, i) => (
                <span key={i} className={i === heroLineas.length - 1 ? "text-[color:var(--color-action-hi)]" : ""}>
                  {i > 0 && <br />}
                  {linea}
                </span>
              ))}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
              {hero.subtitle} {hayGiro ? t("home.hero360") : t("home.heroPhotos")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {heroCtas.map((it, i) => (
                <Link key={it.titulo} href={it.href!} className={`btn text-base ${i === 0 ? "btn-accent" : "btn-outline-light"}`}>
                  <Icon name={it.icono || "grid"} size={18} /> {it.titulo}
                </Link>
              ))}
            </div>
            {heroCifras.length > 0 && (
              <dl className="mt-8 hidden max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6 sm:grid">
                {heroCifras.map((it) => (
                  <div key={it.titulo}><dt className="font-mono text-[10px] uppercase tracking-widest text-white/45">{it.titulo}</dt><dd className="mt-1 text-sm font-semibold text-white/90">{it.texto}</dd></div>
                ))}
              </dl>
            )}
          </div>
          <div className="animate-fade-up delay-2">
            <VehicleFinder />
          </div>
        </div>
      </section>

      {/* ── Categorías principales: tarjeta montada sobre el borde del banner ── */}
      {catHead.visible && topCategorias.length > 0 && (
        <div className="container-x relative z-10 -mt-16 sm:-mt-20">
          <TopCategories items={topCategorias} title={catHead.title} />
        </div>
      )}

      {/* ── Carrusel de destacados por categoría ── */}
      {destHead.visible && slides.length > 0 && (
        <div className="container-x mt-6">
          <FeaturedSlider slides={slides} />
        </div>
      )}

      {/* ── Franja de confianza: lo que el cliente necesita saber antes de comprar ── */}
      {confianza.visible && confianza.items.length > 0 && (
        <section aria-label={t("home.advantages")} className="container-x mt-6">
          <div className="card grid grid-cols-2 gap-x-6 gap-y-4 px-4 py-4 sm:px-6 lg:grid-cols-4">
            {confianza.items.map((it) => (
              <div key={it.titulo} className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[color:var(--color-action)]/10 text-[color:var(--color-action)]">
                  <Icon name={it.icono || "check"} size={17} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold leading-tight text-navy">{it.titulo}</p>
                  <p className="truncate text-[11px] text-slate-500">{it.texto}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Selección de la semana: la pieza marcada en el panel, con su vídeo a la derecha ── */}
      {semana && (
        <section className="mt-10 bg-[color:var(--color-navy-deep)] text-white" aria-labelledby="producto-semana">
          <div className="grid lg:grid-cols-2">
            <div className="flex flex-col justify-center px-4 py-8 sm:px-6 sm:py-10 lg:py-12 lg:pl-[max(1.5rem,calc(100%-37rem))] lg:pr-12">
              <span className="eyebrow eyebrow-light inline-flex items-center gap-2"><Icon name="star" size={14} /> {t("home.weekEyebrow")}</span>
              <h2 id="producto-semana" className="mt-3 font-display text-3xl font-extrabold leading-tight sm:text-4xl">{nombreProducto(semana, lang)}</h2>
              <p className="mt-3 flex flex-wrap items-baseline gap-x-2 text-sm sm:text-base">
                {semana.compareAtUsd && Number(semana.compareAtUsd) > Number(semana.priceUsd) && (
                  <>
                    <span className="text-white/60">{t("home.weekBefore")} {Number(semana.compareAtUsd).toFixed(2)} USD</span>
                    <span className="text-white/40">·</span>
                  </>
                )}
                <span className="font-semibold">{Number(semana.priceUsd).toFixed(2)} USD</span>
                {semana.brand && (<><span className="text-white/40">·</span><span className="text-white/75">{nombreMarca(semana.brand, lang)}</span></>)}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href={`/producto/${semana.slug}`} className="btn btn-primary">{t("home.weekCta")} <Icon name="arrowRight" size={16} /></Link>
                <Link href="/ofertas" className="btn btn-outline-light">{t("home.weekOffers")}</Link>
              </div>
            </div>
            <div className="relative min-h-[240px] bg-black sm:min-h-[320px] lg:min-h-[440px]">
              {videoSemana ? (
                <WeekVideo src={videoSemana} poster={semana.images[0]} label={t("home.weekVideo").replace("{name}", nombreProducto(semana, lang))} />
              ) : (
                <Image src={semana.images[0]} alt={nombreProducto(semana, lang)} fill sizes="(max-width:1024px) 100vw, 45vw"
                  className="object-cover" unoptimized={semana.images[0].endsWith(".svg")} />
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── Accesos rápidos, como los botones de MCV ── */}
      {accesos.visible && accesos.items.length > 0 && (
        <section className="container-x mt-10">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {accesos.items.map((it) => (
              <Link key={it.href ?? it.titulo} href={it.href || "/catalogo"} className="card card-hover group flex items-start gap-3 p-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[color:var(--color-navy)] text-white transition duration-300 group-hover:-translate-y-0.5 group-hover:bg-[color:var(--color-action)] group-hover:text-white">
                  <Icon name={it.icono || "grid"} size={21} />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-sm font-bold text-navy">{it.titulo}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-slate-500">{it.texto}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Valor ── */}
      {valor.visible && valor.items.length > 0 && (
        <section className="container-x mt-4 relative z-10">
          <h2 className="sr-only">{valor.title || t("home.why")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {valor.items.map((it, i) => (
              <div key={it.titulo} className={`card flex gap-3 p-4 sm:block sm:p-5 animate-fade-up delay-${(i % 4) + 1}`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[color:var(--color-navy)]/8 text-[color:var(--color-action-deep)]"><Icon name={it.icono || "check"} size={22} /></span>
                <div className="min-w-0">
                  <h3 className="font-display text-sm font-bold text-navy sm:mt-3.5">{it.titulo}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{it.texto}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Departamentos: un panel por categoría con su tira de productos ── */}
      {departamentos.length > 0 && (
        <div className="container-x mt-10 space-y-5">
          {departamentos.map((d) => (
            <ProductPanel key={d.id} title={nombreCategoria(d, lang)} subtitle={`${d._count.products} ${t("home.products")}`}
              href={`/catalogo?categoria=${d.slug}`} items={d.items.slice(0, 6)} />
          ))}
        </div>
      )}

      {/* ── Ofertas y novedades, lado a lado con el precio por delante ── */}
      {((ofertasHead.visible && offers.length > 0) || (novHead.visible && latest.length > 0)) && (
        <div className="container-x mt-5 grid gap-5 lg:grid-cols-2">
          {ofertasHead.visible && offers.length > 0 && (
            <ProductPanel variante="precio" title={ofertasHead.title} subtitle={ofertasHead.subtitle}
              href={ofertasHead.items[0]?.href || "/ofertas"} items={offers} />
          )}
          {novHead.visible && latest.length > 0 && (
            <ProductPanel variante="precio" title={novHead.title} subtitle={novHead.subtitle} href="/novedades" items={latest.slice(0, 4)} />
          )}
        </div>
      )}

      {/* ── Destacados ── */}
      {destHead.visible && featured.length > 0 && (
        <section className="container-x mt-16">
          <SectionHead eyebrow={destHead.eyebrow} title={destHead.title} subtitle={destHead.subtitle} href="/catalogo" linkLabel={t("home.seeCatalog")} />
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {featured.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        </section>
      )}

      {/* ── Marcas ── */}
      {marcasHead.visible && marquee.length > 0 && (
        <section className="container-x mt-16">
          <p className="text-center font-mono text-xs uppercase tracking-[0.25em] text-slate-400">{marcasHead.title}</p>
          <div className="relative mt-5 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
            <div className="marquee gap-4">
              {marquee.concat(marquee).map((b, i) => (
                <span key={`${b.id}-${i}`} className="grid h-16 w-40 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-white font-display text-sm font-bold text-slate-500">
                  {nombreMarca(b, lang)}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {pasos.visible && <PasosCompra eyebrow={pasos.eyebrow} title={pasos.title} pasos={pasos.items.map((i) => [i.icono || "check", i.titulo || "", i.texto || ""])} />}

      {/* ── CTA final ── */}
      {cierre.visible && (
        <section className="container-x mt-16">
          <div className="card relative overflow-hidden p-8 text-center sm:p-12">
            <div aria-hidden className="absolute inset-0 blueprint-dark" />
            <div className="relative">
              <h2 className="font-display text-2xl font-extrabold text-navy sm:text-3xl">{cierre.title}</h2>
              <p className="mx-auto mt-3 max-w-xl text-slate-500">{cierre.subtitle}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {cierre.items.map((it, i) => (
                  <Link key={it.titulo} href={it.href || "/contacto"} className={`btn ${i === 0 ? "btn-primary" : "btn-ghost"}`}>{it.titulo}</Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
