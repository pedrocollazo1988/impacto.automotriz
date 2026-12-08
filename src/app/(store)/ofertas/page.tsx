import TituloEnfasis from "@/components/site/TituloEnfasis";
import Link from "next/link";
import { metaPagina } from "@/lib/seo";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import ProductCard from "@/components/ProductCard";
import Icon from "@/components/brand/Icon";
import { leerSeccion } from "@/lib/contenido-server";
import { getT } from "@/lib/i18n";
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return metaPagina({ ruta: "/ofertas", titulo: t("deals.meta"), descripcion: t("seo.deals") });
}

export default async function Ofertas() {
  const { t } = await getT();
  const [products, hero, vacio] = await Promise.all([
    prisma.product.findMany({ where: { active: true, compareAtUsd: { not: null } }, orderBy: { id: "desc" }, take: 48, include: { brand: true, category: { select: { slug: true } } } }),
    leerSeccion("ofertas-hero"),
    leerSeccion("ofertas-vacio"),
  ]);
  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-[color:var(--color-navy)] to-[color:var(--color-navy-deep)] text-white">
        <div aria-hidden className="absolute inset-0 blueprint opacity-60" />
        <div className="container-x relative py-14">
          <span className="eyebrow eyebrow-light inline-flex items-center gap-2"><Icon name="tag" size={14} /> {hero.eyebrow}</span>
          <h1 className="mt-2 h-page"><TituloEnfasis texto={hero.title} /></h1>
          <p className="mt-3 max-w-2xl text-white/75">{hero.subtitle}</p>
        </div>
      </section>
      <section className="container-x py-10">
        {products.length ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        ) : (
          <div className="card grid place-items-center p-12 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Icon name="tag" size={26} /></span>
            <h2 className="mt-4 font-display text-lg font-bold text-navy">{vacio.title}</h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500">{vacio.subtitle}</p>
            <Link href="/catalogo" className="btn btn-primary mt-4">{t("deals.viewCatalog")}</Link>
          </div>
        )}
      </section>
    </div>
  );
}
