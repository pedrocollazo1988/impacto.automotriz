import Link from "next/link";
import type { Metadata } from "next";
import { metaPagina } from "@/lib/seo";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getBrandsCached, getCategoriesCached } from "@/lib/catalog";
import ProductCard from "@/components/ProductCard";
import FiltrosCatalogo from "@/components/catalogo/FiltrosCatalogo";
import Icon from "@/components/brand/Icon";
import { getCustomer } from "@/lib/customer-auth";
import { searchProductIds } from "@/lib/catalog";
import { skusConGiro } from "@/lib/photo360";
import { leerSeccion } from "@/lib/contenido-server";
import { getT } from "@/lib/i18n";
import { nombreCategoria, nombreMarca } from "@/lib/datos-i18n";
import { getTiendasActivas, getZona } from "@/lib/tiendas-server";
import ZonaCambiar from "@/components/zona/ZonaCambiar";

const OPCIONES_OTROS = [
  ["disponible", "catalog.onlyAvailable"],
  ["oferta", "catalog.onlyDeals"],
  ["vista3d", "catalog.only360"],
] as const;

export const dynamic = "force-dynamic";
type SP = Promise<Record<string, string | undefined>>;

// Solo la categoría (o la marca) crea una página distinta para Google. La
// búsqueda, el orden y los demás filtros generan miles de combinaciones casi
// iguales: se dejan rastrear para seguir los enlaces, pero no se indexan.
const FILTROS_SIN_INDICE = ["zona", "tienda", "q", "orden", "disponible", "oferta", "vista3d", "min", "max", "make", "model", "year", "pagina"];

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const s = await searchParams;
  const { t, lang } = await getT();
  const categoria = s.categoria ? (await getCategoriesCached()).find((c) => c.slug === s.categoria) : undefined;
  const marca = !categoria && s.marca ? (await getBrandsCached()).find((b) => b.slug === s.marca) : undefined;
  const nombre = categoria ? nombreCategoria(categoria, lang) : marca ? nombreMarca(marca, lang) : null;
  const ruta = categoria ? `/catalogo?categoria=${categoria.slug}` : marca ? `/catalogo?marca=${marca.slug}` : "/catalogo";
  const meta = metaPagina({
    ruta,
    titulo: nombre ? `${nombre} · ${t("cat2.title")}` : t("cat2.title"),
    descripcion: nombre ? t("seo.catalogCategory").replace("{category}", nombre) : t("seo.catalog"),
  });
  const filtrado = FILTROS_SIN_INDICE.some((k) => s[k]) || (s.categoria && s.marca);
  return filtrado ? { ...meta, robots: { index: false, follow: true } } : meta;
}

const ORDENES: [string, string][] = [["novedad", "catalog.sortNew"], ["precio", "catalog.sortPriceAsc"], ["precio-desc", "catalog.sortPriceDesc"], ["popular", "catalog.sortPopular"]];

export default async function Catalogo({ searchParams }: { searchParams: SP }) {
  const s = await searchParams;
  const { t, lang } = await getT();
  const me = await getCustomer();
  const garage = me ? await prisma.garageVehicle.findMany({ where: { customerId: me.id } }) : [];
  const year = s.year ? Number(s.year) : undefined;
  const min = s.min ? Number(s.min) : undefined;
  const max = s.max ? Number(s.max) : undefined;
  const searchIds = s.q?.trim() ? await searchProductIds(s.q.trim()) : null;
  // Tiendas: con zona elegida se enseña lo que hay en sus tiendas (se puede
  // ver todo con ?zona=todo); ?tienda=<slug> filtra por una tienda concreta.
  const [zona, tiendas] = await Promise.all([getZona(), getTiendasActivas().catch(() => [])]);
  const tiendaSel = s.tienda ? tiendas.find((x) => x.slug === s.tienda) : undefined;
  const filtraZona = !tiendaSel && !!zona?.tiendas.length && s.zona !== "todo";
  const idsTienda = tiendaSel ? [tiendaSel.id] : filtraZona ? zona!.tiendas.map((x) => x.id) : null;
  const principal = tiendas.find((x) => x.isMain) ?? tiendas[0];

  const where: Prisma.ProductWhereInput = {
    active: true,
    ...(searchIds ? { id: { in: searchIds.length ? searchIds : [-1] } } : {}),
    ...(s.categoria ? { category: { slug: s.categoria } } : {}),
    ...(s.marca ? { brand: { slug: s.marca } } : {}),
    ...(s.disponible === "1" ? { stock: { gt: 0 } } : {}),
    ...(idsTienda ? { storeStock: { some: { storeId: { in: idsTienda }, qty: { gt: 0 } } } } : {}),
    ...(s.oferta === "1" ? { compareAtUsd: { not: null } } : {}),
    // Solo los SKU con secuencia de fotos real: filtrar por categoría prometía
  // giro en vehículos que la ficha muestra quietos.
  ...(s.vista3d === "1" ? { sku: { in: skusConGiro() } } : {}),
    ...(min !== undefined || max !== undefined ? { priceUsd: { ...(min !== undefined ? { gte: min } : {}), ...(max !== undefined ? { lte: max } : {}) } } : {}),
    ...(s.make || s.model || year ? { fits: { some: {
      ...(s.make ? { make: { contains: s.make } } : {}),
      ...(s.model ? { model: { contains: s.model } } : {}),
      ...(year ? { yearFrom: { lte: year }, yearTo: { gte: year } } : {}),
    } } } : {}),
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput =
    s.orden === "precio" ? { priceUsd: "asc" } : s.orden === "precio-desc" ? { priceUsd: "desc" } : s.orden === "popular" ? { views: "desc" } : { createdAt: "desc" };

  const [products, categories, brands, total, hero] = await Promise.all([
    prisma.product.findMany({ where, orderBy, take: 48, include: { brand: true, category: { select: { slug: true } } } }),
    getCategoriesCached(),
    getBrandsCached(),
    prisma.product.count({ where: { active: true } }),
    leerSeccion("catalogo-hero"),
  ]);
  const link = (o: Record<string, string | undefined>) => {
    const merged = { ...s, ...o };
    const qs = new URLSearchParams(Object.entries(merged).filter(([, v]) => v) as [string, string][]).toString();
    return `/catalogo${qs ? `?${qs}` : ""}`;
  };
  const hayGiro = skusConGiro().length > 0;
  const activeCount = ["tienda", "categoria", "marca", "disponible", "oferta", "vista3d", "min", "max", "make", "model", "year", "q"].filter((k) => s[k]).length;
  const vehLabel = [s.make, s.model, s.year].filter(Boolean).join(" ");

  const Filter = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div className="border-t border-slate-100 py-4 first:border-t-0 first:pt-0">
      <h2 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-navy">{title}</h2>
      {children}
    </div>
  );

  return (
    // min-h-svh: mientras el contenido llega por streaming (o si el filtro deja
    // pocos productos), el pie queda siempre por debajo del pliegue y no cuenta
    // como desplazamiento de diseño.
    <div className="container-x min-h-svh py-8">
      {/* Cabecera */}
      <div className="mb-6">
        <nav className="mb-2 flex items-center gap-1.5 text-xs text-slate-500">
          <Link href="/" className="inline-flex min-h-12 items-center hover:text-navy lg:min-h-0">{t("nav.home")}</Link><Icon name="chevronRight" size={12} /><span className="text-slate-500">{t("nav.catalogo")}</span>
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            {hero.eyebrow && <span className="eyebrow">{hero.eyebrow}</span>}
            <h1 className="h-sec">{hero.title}</h1>
            <p className="mt-1 text-sm text-slate-500">{hero.subtitle} {total} {t("catalog.products")}{vehLabel && ` · ${t("catalog.vehicle")}: ${vehLabel}`}</p>
          </div>
          <form action="/catalogo" className="flex items-center gap-2">
            <input type="hidden" name="categoria" value={s.categoria ?? ""} />
            <select name="orden" aria-label={t("catalog.sort")} defaultValue={s.orden ?? "novedad"} className="input-select min-h-12 w-52 lg:min-h-0">
              {ORDENES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
            </select>
            <button className="btn btn-ghost min-h-12 lg:min-h-0">{t("catalog.apply")}</button>
          </form>
        </div>
      </div>

      {/* Zona del cliente: qué tiendas se están mirando y cómo cambiarlo. */}
      {tiendas.length > 0 && (
        <div className="zona-barra mb-4 text-sm">
          <Icon name="pin" size={18} className="shrink-0 text-[color:var(--color-emphasis)]" />
          <p className="min-w-0 flex-1 text-slate-700">
            {tiendaSel ? t("catalog.zoneStore").replace("{tienda}", tiendaSel.name).replace("{lugar}", `${tiendaSel.municipalityName}, ${tiendaSel.provinceName}`)
              : filtraZona ? t("catalog.zoneFiltered").replace("{tiendas}", zona!.tiendas.map((x) => x.name).join(", ")).replace("{lugar}", `${zona!.municipalityName}, ${zona!.provinceName}`)
              : zona && !zona.tiendas.length ? t("catalog.zoneNone").replace("{provincia}", zona.provinceName).replace("{tienda}", principal?.name ?? "")
              : zona ? t("catalog.zoneAll").replace("{lugar}", zona.municipalityName)
              : t("catalog.zonePick")}
          </p>
          <span className="flex flex-wrap items-center gap-2">
            {tiendaSel && <Link href={link({ tienda: undefined })} className="btn btn-ghost btn-sm">{t("catalog.zoneClearStore")}</Link>}
            {filtraZona && <Link href={link({ zona: "todo" })} className="btn btn-ghost btn-sm">{t("catalog.zoneSeeAll")}</Link>}
            {!tiendaSel && zona?.tiendas.length && s.zona === "todo" ? <Link href={link({ zona: undefined })} className="btn btn-ghost btn-sm">{t("catalog.zoneOnlyMine")}</Link> : null}
            <ZonaCambiar />
          </span>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
        {/* Filtros */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <FiltrosCatalogo abierto={activeCount > 0} resumen={<>
            <Icon name="filter" size={16} /> {t("catalog.filters")} {activeCount > 0 && <span className="badge bg-[color:var(--color-action)] text-white">{activeCount}</span>}
          </>}>
            {tiendas.length > 1 && (
              <Filter title={t("catalog.store")}>
                <div className="space-y-1 text-sm">
                  {tiendas.map((x) => (
                    <Link key={x.id} href={link({ tienda: s.tienda === x.slug ? undefined : x.slug, zona: undefined })}
                      className={`flex min-h-12 items-center gap-2 rounded-lg px-2 py-1.5 transition lg:min-h-0 ${s.tienda === x.slug ? "bg-[color:var(--color-navy)] font-semibold text-white" : "hover:bg-slate-50"}`}>
                      <Icon name="pin" size={14} className={s.tienda === x.slug ? "text-white" : "text-[color:var(--color-emphasis)]"} />
                      <span className="min-w-0 flex-1 truncate">{x.name}</span>
                      <span className={`text-[10px] ${s.tienda === x.slug ? "text-white/70" : "text-slate-500"}`}>{x.municipalityName}</span>
                    </Link>
                  ))}
                </div>
              </Filter>
            )}
            <Filter title={t("catalog.category")}>
              <div className="space-y-1 text-sm">
                {categories.map((c) => (
                  <Link key={c.id} href={link({ categoria: s.categoria === c.slug ? undefined : c.slug })}
                    className={`flex min-h-12 items-center justify-between rounded-lg px-2 py-1.5 transition lg:min-h-0 ${s.categoria === c.slug ? "bg-[color:var(--color-navy)] font-semibold text-white" : "hover:bg-slate-50"}`}>
                    <span>{nombreCategoria(c, lang)}</span><span className={`font-mono text-[10px] ${s.categoria === c.slug ? "text-white/70" : "text-slate-500"}`}>{c._count.products}</span>
                  </Link>
                ))}
              </div>
            </Filter>
            <Filter title={t("catalog.brand")}>
              <div className="flex flex-wrap gap-1.5">
                {brands.map((b) => (
                  <Link key={b.id} href={link({ marca: s.marca === b.slug ? undefined : b.slug })} className={`chip min-h-12 lg:min-h-0 ${s.marca === b.slug ? "chip-active" : ""}`}>{nombreMarca(b, lang)}</Link>
                ))}
                {brands.length === 0 && <p className="text-xs text-slate-500">{t("cat2.noBrands")}</p>}
              </div>
            </Filter>
            <Filter title={t("catalog.priceUsd")}>
              <form action="/catalogo" className="flex items-center gap-2">
                <input type="hidden" name="categoria" value={s.categoria ?? ""} /><input type="hidden" name="marca" value={s.marca ?? ""} />
                <input name="min" type="number" min="0" placeholder={t("catalog.min")} defaultValue={s.min ?? ""} className="input px-2 py-1.5 text-sm" />
                <span className="text-slate-500">—</span>
                <input name="max" type="number" min="0" placeholder={t("catalog.max")} defaultValue={s.max ?? ""} className="input px-2 py-1.5 text-sm" />
                <button className="btn btn-primary min-h-12 px-3 text-xs lg:min-h-0 lg:py-1.5">{t("catalog.go")}</button>
              </form>
            </Filter>
            <Filter title={t("catalog.other")}>
              <div className="space-y-1 text-sm">
                {(OPCIONES_OTROS.filter(([k]) => k !== "vista3d" || hayGiro)).map(([key, label]) => (
                  <Link key={key} href={link({ [key]: s[key] === "1" ? undefined : "1" })}
                    className={`flex min-h-12 items-center gap-2 rounded-lg px-2 py-1.5 transition lg:min-h-0 ${s[key] === "1" ? "bg-[color:var(--color-navy)]/6 font-semibold text-navy" : "hover:bg-slate-50"}`}>
                    <span className={`grid h-4 w-4 place-items-center rounded border ${s[key] === "1" ? "border-[color:var(--color-action)] bg-[color:var(--color-action)] text-white" : "border-slate-300"}`}>
                      {s[key] === "1" && <Icon name="check" size={11} strokeWidth={3} />}
                    </span>
                    {t(label)}
                  </Link>
                ))}
              </div>
            </Filter>
            {activeCount > 0 && <Link href="/catalogo" className="btn btn-ghost mt-3 w-full"><Icon name="refresh" size={16} /> {t("catalog.clear")}</Link>}
          </FiltrosCatalogo>
        </aside>

        {/* Resultados */}
        <section>
          {/* Encabezado de la lista: los títulos de las tarjetas son h3 y sin un
              h2 antes, la jerarquía salta de h1 a h3. */}
          <h2 className="sr-only">{t("catalog.products")}</h2>
          {garage.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              <span className="flex items-center gap-1.5 text-slate-500"><Icon name="car" size={16} /> {t("catalog.myGarage")}:</span>
              {garage.map((g) => <Link key={g.id} href={link({ make: g.make, model: g.model, year: String(g.year) })} className="chip">{g.make} {g.model} {g.year}</Link>)}
            </div>
          )}
          {(s.make || s.model || year || s.q) && (
            <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              {s.q && <span className="chip chip-active">{t("catalog.search")}: {s.q} <Link href={link({ q: undefined })} className="ml-1">×</Link></span>}
              {vehLabel && <span className="chip chip-active">{t("catalog.vehicle")}: {vehLabel} <Link href={link({ make: undefined, model: undefined, year: undefined })} className="ml-1">×</Link></span>}
            </div>
          )}
          {products.length ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{products.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} />)}</div>
          ) : (
            <div className="card grid place-items-center p-12 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400"><Icon name="search" size={26} /></span>
              <h3 className="mt-4 font-display text-lg font-bold text-navy">{t("catalog.noResults")}</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">{idsTienda ? t("catalog.emptyZoneHint") : t("catalog.emptyHint")}</p>
              {idsTienda
                ? <Link href={link({ zona: "todo", tienda: undefined })} className="btn btn-primary mt-4">{t("catalog.zoneSeeAll")}</Link>
                : <Link href="/catalogo" className="btn btn-primary mt-4">{t("catalog.viewAll")}</Link>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
