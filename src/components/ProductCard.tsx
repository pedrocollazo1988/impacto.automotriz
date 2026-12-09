import { usd } from "@/lib/dinero";
import Link from "next/link";
import Image from "next/image";
import Icon from "@/components/brand/Icon";
import CardVideo from "@/components/CardVideo";
import { tieneVista360 } from "@/lib/vista360";
import { fotos360 } from "@/lib/photo360";
import { getT } from "@/lib/i18n";
import { nombreCategoria, nombreMarca, nombreProducto } from "@/lib/datos-i18n";

export type CardProduct = {
  slug: string; name: string; nameEn?: string | null; priceUsd: unknown; compareAtUsd?: unknown; stock: number; images: string[]; videos?: string[];
  brand?: { name: string; nameEn?: string | null } | null; sku?: string; createdAt?: Date | string;
  category?: { slug: string; name?: string; nameEn?: string | null } | null;
};

function discountPct(price: unknown, compare: unknown) {
  const p = Number(price), c = Number(compare);
  if (!c || c <= p) return 0;
  return Math.round(((c - p) / c) * 100);
}

// `priority` solo para las tarjetas de la primera fila: son la imagen más grande
// del pliegue y, en `next/image`, lo demás va con carga diferida (si el LCP está
// en diferido, se retrasa hasta que el navegador lo descubre).
export default async function ProductCard({ p, priority = false }: { p: CardProduct; priority?: boolean }) {
  const { t, lang } = await getT();
  const nombre = nombreProducto(p, lang);
  const categoria = p.category?.name ? { name: p.category.name, nameEn: p.category.nameEn } : null;
  const eyebrow = categoria
    ? nombreCategoria(categoria, lang)
    : p.brand ? nombreMarca(p.brand, lang) : t("card.fallbackCategory");
  const img = p.images[0] ?? "/placeholder.svg";
  // El vídeo manda si existe: enseña la pieza en movimiento en la propia parrilla.
  // Sin foto de portada se usa igualmente, con el vídeo como póster de respaldo.
  const video = p.videos?.find(Boolean);
  const off = discountPct(p.priceUsd, p.compareAtUsd);
  const low = p.stock > 0 && p.stock <= 3;
  const precio = Number(p.priceUsd);
  const antes = Number(p.compareAtUsd) || 0;
  const ahorro = off > 0 ? antes - precio : 0;
  // Como en las tiendas de repuestos de referencia: foto sobre blanco, marca en
  // versalitas, nombre y el precio grande. La tarjeta no tiene marco en reposo;
  // al pasar el ratón aparece el borde y una sombra suave, sin saltos.
  const linea = p.brand ? nombreMarca(p.brand, lang) : eyebrow;
  return (
    <Link href={`/producto/${p.slug}`} className="group relative flex h-full flex-col rounded-xl border border-transparent bg-white p-2.5 transition duration-200 hover:border-slate-200 hover:shadow-[0_12px_32px_-16px_rgb(2_27_72_/_0.35)] sm:p-3">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-[color:var(--color-canvas)]">
        {video ? (
          <CardVideo src={video} poster={img} alt={nombre} />
        ) : (
          <Image src={img} alt={nombre} fill sizes="(max-width:640px) 46vw, (max-width:1024px) 30vw, 240px" className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" unoptimized={img.endsWith(".svg")} priority={priority} />
        )}
        <div className="absolute left-2 top-2 flex flex-col items-start gap-1.5">
          {ahorro > 0 && <span className="tag-save">{t("card.save").replace("{n}", usd(ahorro))}</span>}
          {p.stock <= 0 && <span className="badge bg-slate-900/85 text-white">{t("card.outOfStock")}</span>}
          {low && <span className="badge bg-white/95 text-amber-700">{t("card.lowStock")} {p.stock}</span>}
        </div>
        {off > 0 && (
          <span aria-hidden className="absolute bottom-2 right-2 grid h-11 w-11 place-items-center rounded-full bg-[color:var(--color-emphasis)] font-display text-[13px] font-extrabold text-[#061a3d]">-{off}%</span>
        )}
        {tieneVista360(p.category?.slug) && fotos360(p.sku).length > 0 && (
          <span className="badge absolute right-2 top-2 flex items-center gap-1 bg-[color:var(--color-navy)]/90 text-white" title={t("card.spin360")}>
            <Icon name="cube" size={12} /> 360°
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-0.5 pt-3">
        <span className="truncate text-[11px] font-bold uppercase tracking-wide text-slate-500">{linea}</span>
        <h3 className="mt-0.5 line-clamp-2 text-sm leading-snug text-slate-800 transition group-hover:text-[color:var(--color-action)]">{nombre}</h3>
        <div className="mt-auto pt-2.5">
          {off > 0 && <s className="block text-xs text-slate-500">{usd(antes)} USD</s>}
          <span className={`font-display text-[1.35rem] font-extrabold leading-none sm:text-2xl ${off > 0 ? "text-[color:var(--color-emphasis-ink)]" : "text-navy"}`}>
            {usd(precio)} <span className="text-xs font-bold text-slate-500">USD</span>
          </span>
          <p className={`mt-1.5 flex items-center gap-1 text-xs font-medium ${p.stock > 0 ? "text-emerald-700" : "text-red-600"}`}>
            <span className={`inline-block h-1.5 w-1.5 rounded-full ${p.stock > 0 ? "bg-[color:var(--color-ok)]" : "bg-red-500"}`} />
            {p.stock > 0 ? t("card.inStock") : t("card.outOfStock")}
          </p>
        </div>
      </div>
    </Link>
  );
}
