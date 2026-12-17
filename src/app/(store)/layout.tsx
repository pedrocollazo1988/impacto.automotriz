import { CartProvider } from "@/components/CartProvider";
import { VehicleProvider } from "@/components/VehicleProvider";
import { leerSeccion } from "@/lib/contenido-server";
import PwaRegister from "@/components/PwaRegister";
import Analytics from "@/components/Analytics";
import AvisoCookies from "@/components/site/AvisoCookies";
import SiteHeader from "@/components/site/SiteHeader";
import StoreBars from "@/components/site/StoreBars";
import StoreChrome from "@/components/site/StoreChrome";
import SiteFooter from "@/components/site/SiteFooter";
import ActionRail from "@/components/site/ActionRail";
import Intro from "@/components/site/Intro";
import CartDrawer from "@/components/cart/CartDrawer";
import AccesoGlobal from "@/components/site/AccesoGlobal";
import VentanaBoletin from "@/components/site/VentanaBoletin";
import { buscarSeccion } from "@/lib/contenido";
import { getT } from "@/lib/i18n";
import { prisma } from "@/lib/prisma";
import { getMenuEmpresa, getMenuPrincipal, getRedes } from "@/lib/menu-server";
import ZonaProvider, { type TiendaLigera, type ZonaCliente } from "@/components/zona/ZonaProvider";
import { getTiendasActivas, getZona } from "@/lib/tiendas-server";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [menuPrincipal, menuEmpresa, redes] = await Promise.all([
    getMenuPrincipal().catch(() => []),
    getMenuEmpresa().catch(() => []),
    getRedes().catch(() => []),
  ]);
  const carrito = await leerSeccion("carrito-config").catch(() => null);
  const horas = Number(carrito?.items.find((i) => i.titulo?.toLowerCase().includes("horas"))?.texto) || 24;
  const aviso = carrito?.items.find((i) => i.titulo?.toLowerCase().includes("aviso"))?.texto ?? null;
  // Zona del visitante y tiendas activas (para el selector de la cabecera).
  const [zonaSrv, todas] = await Promise.all([getZona().catch(() => null), getTiendasActivas().catch(() => [])]);
  const tiendas: TiendaLigera[] = todas.map((x) => ({
    id: x.id, slug: x.slug, name: x.name, provinceId: x.provinceId, provinceName: x.provinceName,
    municipalityId: x.municipalityId, municipalityName: x.municipalityName, isMain: x.isMain,
  }));
  const zona: ZonaCliente = zonaSrv && {
    municipalityId: zonaSrv.municipalityId, municipalityName: zonaSrv.municipalityName,
    provinceId: zonaSrv.provinceId, provinceName: zonaSrv.provinceName, alcance: zonaSrv.alcance,
    tiendas: zonaSrv.tiendas.map((x) => ({ id: x.id, slug: x.slug, name: x.name })),
  };
  // Ventana del boletín: lo editado en el panel manda; si sigue el texto de
  // fábrica, se usa la traducción (igual que el bloque del blog).
  const [boletin, { t }] = await Promise.all([leerSeccion("blog-ventana").catch(() => null), getT()]);
  const fab = buscarSeccion("blog-ventana")?.defecto;
  const editable = (valor: string | undefined, fabrica: string | undefined, traducido: string) =>
    valor && valor !== fabrica ? valor : traducido || valor || "";
  // Umbral de envío gratis más bajo de los métodos activos (o de sus reglas de
  // zona): con él el panel del carrito enseña cuánto falta para no pagar envío.
  const umbrales = await prisma.deliveryMethod.findMany({
    where: { active: true },
    select: { freeFromUsd: true, rules: { select: { freeFromUsd: true } } },
  }).catch(() => []);
  const envioGratisDesde = umbrales
    .flatMap((m) => [m.freeFromUsd, ...m.rules.map((r) => r.freeFromUsd)])
    .map((v) => Number(v ?? 0))
    .filter((v) => v > 0)
    .sort((a, b) => a - b)[0] ?? null;
  return (
    <VehicleProvider>
    <CartProvider ttlHoras={horas} aviso={aviso}>
    <ZonaProvider zona={zona} tiendas={tiendas}>
      <Intro />
      <PwaRegister />
      <Analytics />
      <SiteHeader navPrincipal={menuPrincipal} navEmpresa={menuEmpresa} redes={redes} />
      <StoreChrome bars={<StoreBars />}>
        <main className="min-h-[60vh]">{children}</main>
      </StoreChrome>
      <SiteFooter />
      <ActionRail />
      <CartDrawer envioGratisDesde={envioGratisDesde} />
      <AccesoGlobal />
      <AvisoCookies />
      {boletin?.visible && (
        <VentanaBoletin
          eyebrow={editable(boletin.eyebrow, fab?.eyebrow, t("nlpop.eyebrow"))}
          title={editable(boletin.title, fab?.title, t("nlpop.title"))}
          texto={editable(boletin.subtitle, fab?.subtitle, t("nlpop.text"))}
        />
      )}
    </ZonaProvider>
    </CartProvider>
    </VehicleProvider>
  );
}
