import { usd } from "@/lib/dinero";
import Link from "next/link";
import Image from "@/components/Foto"; // next/image con URLs cortas
import Icon from "@/components/brand/Icon";
import CardVideo from "@/components/CardVideo";
import VistaRapida from "@/components/VistaRapida";
import { tieneVista360 } from "@/lib/vista360";
import { fotos360 } from "@/lib/photo360";
import { getT } from "@/lib/i18n";
import { nombreCategoria, nombreMarca, nombreProducto } from "@/lib/datos-i18n";
import { getExistenciasZona } from "@/lib/tiendas-server";

export type CardProduct = {
  id?: number; slug: string; name: string; nameEn?: string | null; priceUsd: unknown; compareAtUsd?: unknown; stock: number; images: string[]; videos?: string[];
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
  // Con zona elegida, la existencia que importa es la de sus tiendas.
  const enZona = p.id != null ? await getExistenciasZona().catch(() => null) : null;
  const qZona = enZona && p.id != null ? enZona.get(p.id) ?? 0 : null;
  const estado = p.stock <= 0 ? "agotado" : qZona == null ? "disponible" : qZona > 0 ? "zona" : "otra";
  const textoEstado = { agotado: t("card.outOfStock"), disponible: t("card.inStock"), zona: t("card.inZone"), otra: t("card.otherStore") }[estado];
  const colorEstado = { agotado: "text-red-600", disponible: "text-emerald-700", zona: "text-emerald-700", otra: "text-amber-700" }[estado];
  const puntoEstado = { agotado: "bg-red-500", disponible: "bg-[color:var(--color-ok)]", zona: "bg-[color:var(--color-ok)]", otra: "bg-amber-500" }[estado];
  // Segunda foto: aparece al pasar el ratón (como en las tiendas de referencia).
  const img2 = !video ? p.images.find((x, i) => i > 0 && x && x !== img) : undefined;
  return (
    <div className="pc-caja">
    <Link href={`/producto/${p.slug}`} className="pc group bg-white">
      <div className="pc-media">
        {video ? (
          <CardVideo src={video} poster={img} alt={nombre} />
        ) : (
          <>
            <Image src={img} alt={nombre} fill sizes="(max-width:640px) 46vw, (max-width:1024px) 30vw, 240px" className={`pc-img ${img2 ? "pc-img-1" : ""}`} unoptimized={img.endsWith(".svg")} priority={priority} />
            {img2 && <Image src={img2} alt="" aria-hidden fill sizes="(max-width:640px) 46vw, (max-width:1024px) 30vw, 240px" className="pc-img pc-img-2" unoptimized={img2.endsWith(".svg")} />}
          </>
        )}
        <div className="pc-tags">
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
      <div className="pc-body">
        <span className="pc-brand text-slate-500">{linea}</span>
        <h3 className="pc-name">{nombre}</h3>
        <div className="mt-auto pt-2.5">
          {off > 0 && <s className="block text-xs text-slate-500">{usd(antes)} USD</s>}
          <span className={`pc-price ${off > 0 ? "text-[color:var(--color-emphasis-ink)]" : "text-navy"}`}>
            {usd(precio)} <span className="text-xs font-bold text-slate-500">USD</span>
          </span>
          <p className={`pc-stock ${colorEstado}`}>
            <span className={`pc-dot ${puntoEstado}`} />
            {textoEstado}
          </p>
        </div>
      </div>
    </Link>
    {p.stock > 0 && <VistaRapida slug={p.slug} nombre={nombre} />}
    </div>
  );
}
