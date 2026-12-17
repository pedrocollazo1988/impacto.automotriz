import { usd } from "@/lib/dinero";
import Link from "next/link";
import CierreCta from "@/components/site/CierreCta";
import { BlogPortada, PreguntasPortada, TestimoniosPortada } from "@/components/site/PortadaExtras";
import ZonaSugerencia from "@/components/zona/ZonaSugerencia";
import Image from "@/components/Foto"; // next/image con URLs cortas
import { prisma } from "@/lib/prisma";
import { getBrandsCached, getCategoriesCached } from "@/lib/catalog";
import Icon from "@/components/brand/Icon";
import VehicleFinder from "@/components/site/VehicleFinder";
import PasosCompra from "@/components/site/PasosCompra";
import WeekVideo from "@/components/site/WeekVideo";
import FeaturedSlider, { type Slide } from "@/components/site/FeaturedSlider";
import Countdown from "@/components/site/Countdown";
import { BrandBand, CategoryRow, CategoryTiles, CompactList, ProductRail, PromoBanners, ServiceBento, type PromoDespiece, type PromoOferta, type Tile } from "@/components/site/HomeBlocks";
import HeroBackdrop from "@/components/site/HeroBackdrop";
import HeroGiro, { type HeroGiroDatos } from "@/components/site/HeroGiro";
import { skusConGiro } from "@/lib/photo360";
import VideoPresentacion from "@/components/site/VideoPresentacion";
import { FOTOS_DESPIECE, GIRO_KVITOVA, VEHICULO_KVITOVA, VIDEO_KVITOVA, esTricicloKvitova } from "@/lib/kvitova-media";
import { leerSeccion } from "@/lib/contenido-server";
import { getT } from "@/lib/i18n";
import { jsonLd, urlAbsoluta } from "@/lib/seo";
import type { Metadata } from "next";
import { descripcionCategoria, descripcionProducto, nombreCategoria, nombreMarca, nombreProducto } from "@/lib/datos-i18n";
export const dynamic = "force-dynamic";

// Título y descripción vienen del layout; aquí solo falta la URL canónica.
export const metadata: Metadata = { alternates: { canonical: "/" } };

const CAT_ICON: Record<string, string> = { frenos: "gauge", "sistema-electrico": "bolt", electrico: "bolt", suspension: "layers", "triciclos-electricos": "battery", motor: "wrench", accesorios: "box" };

export default async function Home() {
  const { t, lang } = await getT();
  const hayGiro = skusConGiro().length > 0;
  const [confianza, accesos, hero, catHead, destHead, ofertasHead, novHead, marcasHead, pasos, cierre] = await Promise.all([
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
  const [todos, offers, categories, brands, total, totalOfertas] = await Promise.all([
    prisma.product.findMany({ where: { active: true }, orderBy: { id: "desc" }, include: { brand: true, category: { select: { slug: true, name: true, nameEn: true } } } }),
    prisma.product.findMany({ where: { active: true, compareAtUsd: { not: null } }, take: 12, orderBy: { id: "desc" }, include: { brand: true, category: { select: { slug: true, name: true, nameEn: true } } } }),
    getCategoriesCached(),
    getBrandsCached(),
    prisma.product.count({ where: { active: true } }),
    prisma.product.count({ where: { active: true, compareAtUsd: { not: null } } }),
  ]);

  // «Compra por marca» enseña solo marcas con algún producto a la venta: las que
  // quedaron vacías (de pruebas o duplicadas) llevaban a un catálogo en blanco.
  const marcasConProductos = new Set(todos.map((p) => p.brand?.id).filter(Boolean));
  const marcasVisibles = brands.filter((b) => marcasConProductos.has(b.id)).slice(0, 12);

  const latest = [...todos].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 8);

  // Filas por departamento, como las secciones de la tienda de MCV: cada una
  // con su encabezado y una tira de productos, de la categoría con más stock.
  const departamentos = categories
    .map((c) => ({ ...c, items: todos.filter((p) => p.category?.slug === c.slug).slice(0, 6) }))
    .filter((c) => c.items.length >= 2)
    .sort((a, b) => b.items.length - a.items.length)
    .slice(0, 4);
  // Escaparate del banner: el triciclo Kvitova girando 360° en cuanto se entra.
  // Solo aparece cuando su ficha tiene material real subido en el panel (GLB del
  // visor 3D o vídeo girando); sin él, el banner queda como siempre.
  // Vale el vídeo del giro 360, el del visor 3D o, si no hay, el primer vídeo
  // de la ficha (el que se grabó dando la vuelta al triciclo).
  const esKvitova = esTricicloKvitova;
  const videoGiro = (p: (typeof todos)[number]) => p.spin360Video || p.model3dVideo || p.videos[0] || null;
  const conGiro = todos.filter((p) => esKvitova(p) && (p.model3dUrl || videoGiro(p)));
  const kvitova = conGiro.find((p) => p.model3dUrl) ?? conGiro.find((p) => p.slug === "triciclo-electrico-cargo") ?? conGiro.find((p) => p.featured) ?? conGiro[0];
  // Si el panel no tiene un modelo 3D, el banner usa el giro 360° de estudio
  // (vídeo propio de la tienda, en public/kvitova) en vez del vídeo de la ficha.
  const giro: HeroGiroDatos | null = kvitova ? {
    slug: kvitova.slug, nombre: nombreProducto(kvitova, lang), precio: Number(kvitova.priceUsd),
    modelo: kvitova.model3dUrl,
    ...(kvitova.model3dUrl
      ? { video: videoGiro(kvitova) }
      : { video: GIRO_KVITOVA.mp4, videoWebm: GIRO_KVITOVA.webm, poster: GIRO_KVITOVA.poster }),
    foto: kvitova.images.find((src) => !src.endsWith(".svg")) ?? kvitova.images[0] ?? null,
  } : null;
  // Ficha a la que lleva el vídeo de presentación del triciclo.
  const fichaKvitova = kvitova
    ?? todos.find((p) => p.slug === "triciclo-electrico-cargo" && esKvitova(p))
    ?? todos.find(esKvitova);
  const heroLineas = hero.title.split("\n");
  const heroCtas = hero.items.filter((i) => i.href);
  const heroEyebrow = hero.eyebrow.replace("{total}", String(total));

  // El producto de la semana lo marca el panel; si nadie lo marcó, se enseña el
  // último que tenga vídeo, que es el que puede lucirlo a la derecha.
  // El triciclo que ya gira en el banner no se repite aquí abajo.
  const candidatos = todos.filter((p) => p.id !== kvitova?.id);
  const semana = candidatos.find((p) => p.weekProduct && p.images[0])
    ?? [...candidatos].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).find((p) => p.videos.length > 0 && p.images[0]);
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

  // Fondo del banner: fotos de destacados (las marcadas en el panel primero),
  // una por producto, sin repetir y sin ilustraciones SVG de relleno.
  const fotosHero = Array.from(new Set(
    [...conFoto.filter((p) => p.featured), ...conFoto]
      .map((p) => p.images[0])
      .filter((src) => !src.endsWith(".svg")),
  )).slice(0, 5);

  // Foto de portada de cada categoría: la de un destacado suyo o, si no hay,
  // la de cualquier producto con foto real (las ilustraciones SVG van al final).
  const fotoDe = (slug: string) => {
    const deCat = conFoto.filter((p) => p.category?.slug === slug);
    const reales = deCat.filter((p) => !p.images[0].endsWith(".svg"));
    return (reales.find((p) => p.featured) ?? reales[0] ?? deCat[0])?.images[0] ?? null;
  };
  const masGrande = Math.max(0, ...categories.map((c) => c._count.products));
  const tiles: Tile[] = categories
    .filter((c) => c._count.products > 0)
    .map((c) => ({
      slug: c.slug, nombre: nombreCategoria(c, lang), texto: descripcionCategoria(c, lang) ?? "",
      img: fotoDe(c.slug), total: c._count.products,
      etiqueta: c._count.products === masGrande ? t("home.bestTag") : undefined,
    }));
  const tilePorSlug = new Map(tiles.map((x) => [x.slug, x]));

  // Banners de promoción: el descuento más alto real de las ofertas (nada de
  // porcentajes inventados) y el despiece del Kvitova con sus primeros puntos.
  const rebajas = offers.filter((p) => p.compareAtUsd && Number(p.compareAtUsd) > Number(p.priceUsd));
  const dto = (p: (typeof offers)[number]) => 1 - Number(p.priceUsd) / Number(p.compareAtUsd);
  const mejorOferta = [...rebajas].sort((a, b) => dto(b) - dto(a))[0];
  const fotoOferta = [...rebajas].sort((a, b) => dto(b) - dto(a)).find((p) => p.images[0] && !p.images[0].endsWith(".svg"));
  const promoOferta: PromoOferta | null = mejorOferta ? {
    total: totalOfertas, maxDescuento: Math.floor(dto(mejorOferta) * 100),
    img: fotoOferta?.images[0] ?? null, nombre: nombreProducto(mejorOferta, lang),
  } : null;
  const lamina = FOTOS_DESPIECE[VEHICULO_KVITOVA]?.[0];
  const promoDespiece: PromoDespiece | null = lamina ? {
    href: `/despiece/${VEHICULO_KVITOVA}`, img: lamina.src, puntos: lamina.puntos.slice(0, 3).map(({ x, y }) => ({ x, y })),
  } : null;

  // Mosaico de servicios: los accesos del panel, cada uno con una foto real
  // distinta de la tienda. El despiece y la transportación llevan su propia
  // foto (la lámina del despiece y el triciclo de carga) en vez de una pieza
  // cualquiera, para que la imagen cuente de qué va cada servicio.
  const fotosLibres = Array.from(new Set(conFoto.map((p) => p.images[0]).filter((src) => !src.endsWith(".svg"))));
  const fotoTriciclo = giro?.foto && !giro.foto.endsWith(".svg") ? giro.foto : null;
  const fotoServicio = (href: string, i: number) =>
    (href.startsWith("/despiece") && lamina?.src)
    || ((href.startsWith("/transportacion") || href.startsWith("/renta")) && fotoTriciclo)
    || fotosLibres[(i * 3 + 2) % Math.max(1, fotosLibres.length)]
    || null;
  const servicios = accesos.visible
    ? accesos.items.map((it, i) => ({
        titulo: it.titulo || "", texto: it.texto || "", href: it.href || "/catalogo", icono: it.icono || "grid",
        img: fotoServicio(it.href || "/catalogo", i),
      }))
    : [];

  // Subtítulo y botones del banner, bajo el titular. Con el triciclo girando,
  // en el móvil el giro va primero para que quede a la vista sin desplazarse.
  const heroTexto = (
    <>
      <p className={`mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg`}>
        {hero.subtitle} {hayGiro || giro ? t("home.hero360") : t("home.heroPhotos")}
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        {heroCtas.map((it, i) => (
          <Link key={it.titulo} href={it.href!} className={`btn ${i === 0 ? "btn-emphasis" : "btn-outline-light"}`}>
            {it.titulo} <Icon name="chevronRight" size={16} />
          </Link>
        ))}
      </div>
    </>
  );

  // Lo último que entró al catálogo, como lista para buscadores y asistentes:
  // así saben qué se vende sin tener que recorrer el catálogo entero.
  const listaNovedades = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: lang === "en" ? "New arrivals" : "Novedades del catálogo",
    itemListElement: latest.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: urlAbsoluta(`/producto/${p.slug}`), name: nombreProducto(p, lang) })),
  };

  return (
    <div className="pb-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(listaNovedades) }} />
      {/* ── Banner: fotos de destacados detrás, titular en mayúsculas y buscador por vehículo ── */}
      <section className="relative overflow-hidden bg-[color:var(--color-navy-deep)] text-white">
        <HeroBackdrop images={fotosHero} />
        <div className={`container-x relative grid grid-cols-1 items-center gap-8 ${giro ? "pb-14 pt-5 sm:pb-20 sm:pt-8 lg:grid-cols-2 lg:gap-x-12 lg:gap-y-6 lg:pb-24 lg:pt-10" : "pb-14 pt-10 sm:pb-20 sm:pt-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 lg:pb-28 lg:pt-20"}`}>
          <div className={giro ? "lg:col-start-1 lg:row-start-1" : ""}>
            <span className="eyebrow !text-[color:var(--color-emphasis)]">{heroEyebrow}</span>
            <h1 className="hero-titulo mt-3">
              {heroLineas.map((linea, i) => (
                <span key={i} className={`linea${i === heroLineas.length - 1 ? " text-[color:var(--color-emphasis)]" : ""}`}>
                  <span>{linea}</span>
                </span>
              ))}
            </h1>
            {heroTexto}
          </div>
          {giro && (
            <div className="order-first min-w-0 lg:order-none lg:col-start-2 lg:row-start-1 lg:self-center">
              <HeroGiro datos={giro} />
            </div>
          )}
          <div className={giro ? "lg:col-span-2" : ""}>
            <VehicleFinder ancho={!!giro} categorias={categories.filter((c) => c._count.products > 0).map((c) => ({ slug: c.slug, nombre: nombreCategoria(c, lang) }))} />
          </div>
        </div>
        <svg className="hero-corte" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true">
          <polygon className="raya" points="0,47 1000,0 1000,7 0,54" />
          <polygon className="suelo" points="0,54 1000,7 1000,60 0,60" />
        </svg>
      </section>

      {/* ── Categorías: banda oscura con una tarjeta alta por categoría ── */}
      {catHead.visible && <CategoryTiles title={catHead.title} subtitle={catHead.subtitle} items={tiles} />}

      {/* ── Banners de promoción: ofertas y despiece ── */}
      <PromoBanners oferta={promoOferta} despiece={promoDespiece} />

      {/* ── Filas por categoría: tarjeta con foto + tira de productos ── */}
      {departamentos.map((d) => {
        const tile = tilePorSlug.get(d.slug);
        return tile ? <CategoryRow key={d.id} tile={tile} items={d.items} /> : null;
      })}

      {/* ── Servicios en mosaico ── */}
      <ServiceBento items={servicios} />

      {/* ── Vídeo del triciclo Kvitova (se carga al acercarse) ── */}
      <section className="container-x mt-12 sm:mt-16" aria-labelledby="video-kvitova">
        <div className="grid items-center gap-6 lg:grid-cols-[1.4fr_1fr] lg:gap-12">
          <VideoPresentacion src={VIDEO_KVITOVA.src} poster={VIDEO_KVITOVA.poster} label={t("kv.videoLabel")} playLabel={t("kv.videoPlay")} />
          <div>
            <span className="eyebrow !text-[color:var(--color-emphasis-ink)]">Kvitova</span>
            <h2 id="video-kvitova" className="mt-1 h-sec">{t("kv.videoTitle")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">{t("kv.videoText")}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              {fichaKvitova && (
                <Link href={`/producto/${fichaKvitova.slug}`} className="btn btn-emphasis">{t("kv.videoProduct")} <Icon name="chevronRight" size={16} /></Link>
              )}
              <Link href={`/despiece/${VEHICULO_KVITOVA}`} className="btn btn-ghost"><Icon name="wrench" size={15} /> {t("kv.videoParts")}</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Destacados por categoría (pestañas) ── */}
      {destHead.visible && slides.length > 0 && (
        <section className="container-x mt-12 sm:mt-16">
          <h2 className="h-sec">{destHead.title}</h2>
          {destHead.subtitle && <p className="mt-2 max-w-2xl text-sm text-slate-500">{destHead.subtitle}</p>}
          <div className="mt-6"><FeaturedSlider slides={slides} /></div>
        </section>
      )}

      {/* ── Oferta de la semana con cuenta atrás ── */}
      {semana && (
        <section className="container-x mt-12 sm:mt-16" aria-labelledby="producto-semana">
          <div className="text-center">
            <span className="eyebrow !text-[color:var(--color-emphasis-ink)]">{t("home.weekEyebrow")}</span>
          </div>
          <div className="mt-6 grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[color:var(--color-canvas)]">
              {videoSemana ? (
                <WeekVideo src={videoSemana} poster={semana.images[0]} label={t("home.weekVideo").replace("{name}", nombreProducto(semana, lang))} />
              ) : (
                <Image src={semana.images[0]} alt={nombreProducto(semana, lang)} fill sizes="(max-width:1024px) 100vw, 45vw"
                  className="object-cover" unoptimized={semana.images[0].endsWith(".svg")} />
              )}
            </div>
            <div>
              <Countdown />
              {semana.brand && <p className="mt-6 text-xs font-bold uppercase tracking-wide text-slate-500">{nombreMarca(semana.brand, lang)}</p>}
              <h2 id="producto-semana" className="mt-1 font-display text-3xl font-extrabold uppercase leading-[1.02] text-navy sm:text-4xl">{nombreProducto(semana, lang)}</h2>
              <p className="mt-4">
                {semana.compareAtUsd && Number(semana.compareAtUsd) > Number(semana.priceUsd) && (
                  <s className="block text-sm text-slate-500">{t("home.weekBefore")} {usd(Number(semana.compareAtUsd))} USD</s>
                )}
                <span className="font-display text-4xl font-extrabold text-[color:var(--color-emphasis-ink)]">{usd(Number(semana.priceUsd))} <span className="text-base font-bold text-slate-500">USD</span></span>
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={`/producto/${semana.slug}`} className="btn btn-emphasis">{t("home.weekCta")} <Icon name="chevronRight" size={16} /></Link>
                <Link href="/ofertas" className="btn btn-ghost">{t("home.weekOffers")}</Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── Ofertas en tira ── */}
      {ofertasHead.visible && (
        <ProductRail title={ofertasHead.title} subtitle={ofertasHead.subtitle} href={ofertasHead.items[0]?.href || "/ofertas"} items={offers} />
      )}

      {/* ── Novedades en lista compacta ── */}
      {novHead.visible && <CompactList title={novHead.title} href="/novedades" items={latest} />}


      {/* ── Compra por marca ── */}
      {marcasHead.visible && <BrandBand title={t("home.brandsShop")} brands={marcasVisibles.map((b) => ({ slug: b.slug, nombre: nombreMarca(b, lang) }))} />}

      {pasos.visible && <PasosCompra eyebrow={pasos.eyebrow} title={pasos.title} pasos={pasos.items.map((i) => [i.icono || "check", i.titulo || "", i.texto || ""])} />}

      {/* ── Opiniones, guías del blog y preguntas frecuentes ── */}
      <TestimoniosPortada />
      <BlogPortada />
      <PreguntasPortada />

      {/* ── Garantías de compra, al final como en las tiendas de referencia ── */}
      {confianza.visible && confianza.items.length > 0 && (
        <section aria-label={t("home.advantages")} className="container-x mt-12 sm:mt-16">
          <div className="grid gap-6 border-y border-slate-200 py-8 sm:grid-cols-2 lg:grid-cols-4">
            {confianza.items.map((it) => (
              <div key={it.titulo} className="flex items-center gap-3.5">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[color:var(--color-navy)] text-white">
                  <Icon name={it.icono || "check"} size={21} />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-extrabold uppercase text-navy">{it.titulo}</p>
                  <p className="text-xs text-slate-500">{it.texto}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Cierre ── */}
      {cierre.visible && (
        <CierreCta titulo={cierre.title} texto={cierre.subtitle} botones={cierre.items.map((it) => ({ titulo: it.titulo, href: it.href || "/contacto" }))} />
      )}
      <ZonaSugerencia />
    </div>
  );
}
