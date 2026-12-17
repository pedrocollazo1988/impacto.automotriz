import Link from "next/link";
import Icon from "@/components/brand/Icon";
import ZonaCambiar from "@/components/zona/ZonaCambiar";
import { getT } from "@/lib/i18n";
import { existenciasPorTienda, getZona } from "@/lib/tiendas-server";
import { nivelStock } from "@/lib/tiendas";
import { ubicacion } from "@/lib/ubicacion";

// Ficha de producto: cuántas unidades hay en cada tienda, con la de la zona del
// cliente primero y destacada, y cómo llegar o escribir a cada una.
export default async function ExistenciasTiendas({ productId, umbral = 3 }: { productId: number; umbral?: number }) {
  const [filas, zona, { t, lang }] = await Promise.all([existenciasPorTienda(productId).catch(() => []), getZona(), getT()]);
  if (!filas.length) return null;
  const cercanas = new Set(zona?.tiendas.map((x) => x.id) ?? []);
  const lista = [...filas].sort((a, b) => Number(cercanas.has(b.tienda.id)) - Number(cercanas.has(a.tienda.id)));
  const enZona = lista.filter((f) => cercanas.has(f.tienda.id)).reduce((s, f) => s + f.qty, 0);
  const total = lista.reduce((s, f) => s + f.qty, 0);
  const texto = (q: number) => {
    const n = nivelStock(q, umbral);
    return n === "agotado" ? t("stores.out") : n === "pocas" ? t("stores.few").replace("{n}", String(q)) : t("stores.units").replace("{n}", String(q));
  };
  return (
    <section className="card p-4" aria-labelledby="stock-tiendas-titulo">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="stock-tiendas-titulo" className="flex items-center gap-2 font-display text-sm font-bold text-navy"><Icon name="pin" size={16} /> {t("stores.stockTitle")}</h3>
        <ZonaCambiar className="text-xs font-semibold text-[color:var(--color-action)] hover:underline inline-flex items-center gap-1 min-h-10" />
      </div>
      {zona && cercanas.size > 0 && enZona === 0 && total > 0 && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{t("stores.notInZone")}</p>
      )}
      {!zona && <p className="mt-1 text-xs text-slate-500">{t("stores.pickHint")}</p>}
      <ul className="stock-tiendas mt-2 text-sm">
        {lista.map(({ tienda, qty }) => {
          const nivel = nivelStock(qty, umbral);
          const mapa = ubicacion(tienda.address, tienda.lat != null && tienda.lng != null ? `${tienda.lat},${tienda.lng}` : null, lang);
          const cercana = cercanas.has(tienda.id);
          return (
            <li key={tienda.id} data-cercana={cercana}>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 font-semibold text-navy">
                  {tienda.name}
                  {cercana && <span className="rounded-full bg-[color:var(--color-emphasis)] px-1.5 py-px text-[10px] font-extrabold uppercase text-[#061a3d]">{t("stores.yourZone")}</span>}
                </p>
                <p className="truncate text-xs text-slate-500">{tienda.municipalityName}, {tienda.provinceName}</p>
              </div>
              <span className={`stock-nivel stock-nivel-${nivel}`}>{texto(qty)}</span>
              <div className="col-span-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <a href={mapa.comoLlegar} target="_blank" rel="noopener" className="inline-flex min-h-8 items-center gap-1 font-semibold text-[color:var(--color-action)] hover:underline"><Icon name="arrowRight" size={12} /> {t("stores.directions")}</a>
                {tienda.phone && <a href={`tel:${tienda.phone.replace(/[^\d+]/g, "")}`} className="inline-flex min-h-8 items-center gap-1 text-slate-600 hover:text-navy"><Icon name="phone" size={12} /> {tienda.phone}</a>}
                {tienda.whatsapp && <a href={`https://wa.me/${tienda.whatsapp}`} target="_blank" rel="noopener" className="inline-flex min-h-8 items-center gap-1 text-emerald-700 hover:underline"><Icon name="whatsapp" size={12} /> WhatsApp</a>}
              </div>
            </li>
          );
        })}
      </ul>
      <Link href="/tiendas" className="mt-2 inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-[color:var(--color-action)] hover:underline">{t("stores.seeAll")} <Icon name="chevronRight" size={12} /></Link>
    </section>
  );
}
