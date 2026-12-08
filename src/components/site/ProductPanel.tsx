import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/brand/Icon";
import { getT } from "@/lib/i18n";
import { nombreProducto } from "@/lib/datos-i18n";

type Item = { slug: string; name: string; nameEn?: string | null; priceUsd: unknown; compareAtUsd?: unknown; images: string[] };

/**
 * Panel blanco con una tira de productos en miniatura: foto cuadrada sobre gris
 * claro y, debajo, el nombre o solo el precio. Es la sección compacta de la
 * portada; la ficha completa (stock, 360°, vídeo) sigue en ProductCard.
 *
 * `variante="precio"` enseña solo el precio grande (panel a media anchura);
 * `"nombre"` enseña nombre + precio (panel a anchura completa).
 */
export default async function ProductPanel({
  title, subtitle, href, items, variante = "nombre", className = "",
}: { title: string; subtitle?: string; href: string; items: Item[]; variante?: "nombre" | "precio"; className?: string }) {
  const { t, lang } = await getT();
  if (items.length === 0) return null;
  const rejilla = variante === "precio"
    ? "grid grid-cols-2 sm:grid-cols-4"
    // En móvil la tira se desliza de lado (como en las apps de tienda) para no
    // apilar seis fotos por categoría; desde tablet vuelve a ser rejilla.
    : "no-scrollbar -mx-4 flex snap-x overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6";
  return (
    <section className={`card flex min-w-0 flex-col p-4 sm:p-5 ${className}`}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold text-navy sm:text-xl">{title}</h2>
          {subtitle && <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-sm">{subtitle}</p>}
        </div>
        <Link href={href} className="flex shrink-0 items-center gap-1 text-sm font-bold text-[color:var(--color-action)] transition hover:text-navy">
          {t("home.seeAll")} <Icon name="arrowRight" size={15} />
        </Link>
      </div>
      <ul className={`mt-4 gap-3 ${rejilla}`}>
        {items.map((p) => {
          const nombre = nombreProducto(p, lang);
          const img = p.images[0] ?? "/placeholder.svg";
          const precio = Number(p.priceUsd);
          const antes = Number(p.compareAtUsd) || 0;
          const off = antes > precio ? Math.round(((antes - precio) / antes) * 100) : 0;
          return (
            <li key={p.slug} className={variante === "nombre" ? "w-[42%] shrink-0 snap-start sm:w-auto" : undefined}>
              <Link href={`/producto/${p.slug}`} className="group block" aria-label={variante === "precio" ? `${nombre} · ${precio.toFixed(2)} USD` : undefined}>
                <span className="relative block aspect-square overflow-hidden rounded-xl bg-[color:var(--color-canvas)]">
                  <Image src={img} alt={variante === "precio" ? "" : nombre} fill
                    sizes={variante === "precio" ? "(max-width:640px) 45vw, (max-width:1024px) 22vw, 140px" : "(max-width:640px) 45vw, (max-width:1024px) 30vw, 190px"}
                    className="object-cover transition-transform duration-500 group-hover:scale-105" unoptimized={img.endsWith(".svg")} />
                  {off > 0 && <span className="badge absolute left-1.5 top-1.5 bg-[color:var(--color-action-hi)] text-[color:var(--color-navy-deep)]">-{off}%</span>}
                </span>
                {variante === "nombre" && (
                  <span className="mt-2 line-clamp-2 text-[13px] font-semibold leading-snug text-slate-800 group-hover:text-[color:var(--color-action)]">{nombre}</span>
                )}
                <span className={`flex flex-wrap items-baseline gap-x-1.5 ${variante === "precio" ? "mt-2 justify-center" : "mt-1"}`}>
                  <span className={`whitespace-nowrap font-display font-extrabold text-navy ${variante === "precio" ? "text-base sm:text-lg" : "text-sm"}`}>{precio.toFixed(2)} <span className="text-[10px] font-bold text-slate-500">USD</span></span>
                  {off > 0 && <s className="text-[11px] text-slate-500">{antes.toFixed(2)}</s>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
