import Link from "next/link";
import Image from "@/components/Foto";
import Icon from "@/components/brand/Icon";
import Rail from "@/components/site/Rail";
import SectionHead from "@/components/site/SectionHead";
import PreguntasFicha from "@/components/producto/PreguntasFicha";
import { prisma } from "@/lib/prisma";
import { getT } from "@/lib/i18n";
import { leerSeccion } from "@/lib/contenido-server";
import { articulosDesdeItems, formatearFecha } from "@/lib/blog-articulos";
import { nombreProducto } from "@/lib/datos-i18n";

/** «Lo que dicen los clientes»: reseñas verificadas en carrusel, con la pieza
 *  que compraron. Sin reseñas publicadas, el bloque no sale. */
export async function TestimoniosPortada() {
  const { t, lang } = await getT();
  const resenas = await prisma.review.findMany({
    where: { visible: true, rating: { gte: 4 } },
    orderBy: { createdAt: "desc" },
    take: 10,
    include: {
      customer: { select: { name: true } },
      product: { select: { slug: true, name: true, nameEn: true, images: true } },
    },
  }).catch(() => []);
  if (!resenas.length) return null;
  return (
    <section className="container-x mt-14 sm:mt-20" aria-label={t("home.reviewsTitle")}>
      <Rail heading={<SectionHead title={t("home.reviewsTitle")} subtitle={t("home.reviewsSub")} href="/testimonios" linkLabel={t("home.reviewsAll")} />}>
        {resenas.map((r) => {
          const nombre = nombreProducto(r.product, lang);
          return (
            <article key={r.id} className="testimonio w-[85%] shrink-0 snap-start sm:w-[48%] lg:w-[32%]">
              <span aria-hidden className="testimonio-comillas">“</span>
              <div className="flex items-center gap-1" aria-label={t("reviews2.stars").replace("{n}", String(r.rating))}>
                {[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" size={15} className={i <= r.rating ? "text-[color:var(--color-emphasis)]" : "text-slate-300"} style={i <= r.rating ? { fill: "currentColor" } : undefined} />)}
                <b className="ml-1 text-sm text-navy">{r.rating.toFixed(1)}</b>
              </div>
              <p className="mt-3 line-clamp-5 leading-relaxed text-slate-600">{r.comment}</p>
              <p className="mt-3 text-sm font-bold text-navy">— {r.customer.name.split(" ")[0]}</p>
              <Link href={`/producto/${r.product.slug}`} className="testimonio-pieza">
                <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-white">
                  <Image src={r.product.images[0] || "/placeholder.svg"} alt="" fill sizes="44px" className="object-contain" unoptimized={(r.product.images[0] || "").endsWith(".svg")} />
                </span>
                <span className="line-clamp-2 text-xs font-semibold">{nombre}</span>
                <Icon name="chevronRight" size={14} className="ml-auto shrink-0" />
              </Link>
            </article>
          );
        })}
      </Rail>
    </section>
  );
}

/** «Del blog»: las tres primeras guías del panel con foto y extracto. */
export async function BlogPortada() {
  const { t, lang } = await getT();
  const guias = await leerSeccion("blog-articulos").catch(() => null);
  if (!guias?.visible) return null;
  const articulos = articulosDesdeItems(guias.items, lang).slice(0, 3);
  if (!articulos.length) return null;
  return (
    <section className="container-x mt-14 sm:mt-20">
      <SectionHead title={t("home.blogTitle")} subtitle={t("home.blogSub")} href="/blog" linkLabel={t("home.blogAll")} />
      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {articulos.map((a) => (
          <Link key={a.slug} href={`/blog#${a.slug}`} className="blog-tarjeta group">
            <span className="relative block aspect-[16/10] overflow-hidden rounded-xl bg-slate-100">
              <Image src={a.image} alt={a.imageAlt} fill sizes="(max-width:768px) 100vw, 33vw" className="object-cover transition-transform duration-700 group-hover:scale-105" unoptimized={a.image.endsWith(".svg")} />
              {a.brand && <span className="absolute left-3 top-3 rounded-md bg-[color:var(--color-emphasis)] px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-[#061a3d]">{a.brand}</span>}
            </span>
            <span className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              {a.date && <span className="inline-flex items-center gap-1"><Icon name="clock" size={13} />{formatearFecha(a.date, lang)}</span>}
              {a.readingTime > 0 && <span>{t("home.blogMin").replace("{n}", String(a.readingTime))}</span>}
            </span>
            <span className="mt-1.5 block font-display text-lg font-extrabold leading-snug text-navy group-hover:underline">{a.title}</span>
            <span className="mt-1.5 line-clamp-3 block text-sm text-slate-600">{a.excerpt}</span>
            <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-[color:var(--color-action-deep)]">{t("home.blogRead")} <Icon name="arrowRight" size={14} /></span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Preguntas frecuentes en acordeón (las del panel, sección «faq»). */
export async function PreguntasPortada() {
  const { t } = await getT();
  const faq = await leerSeccion("faq").catch(() => null);
  if (!faq?.visible || !faq.items.length) return null;
  return (
    <div className="container-x mt-2 sm:mt-6">
      <PreguntasFicha titulo={t("home.faqTitle")} verTodas={t("pdp.faqAll")} items={faq.items.slice(0, 6)} columnas />
    </div>
  );
}
