import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { can, requirePage } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { admT } from "@/lib/admin/textos";
import TiendasAdmin, { type TiendaAdmin } from "@/components/admin/TiendasAdmin";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await getT();
  return { title: admT(lang)("st.title") };
}

export default async function TiendasPage() {
  const u = await requirePage("logistics");
  const [tiendas, sumas, conStock] = await Promise.all([
    prisma.store.findMany({ include: { province: { select: { name: true } }, municipality: { select: { name: true } } }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.storeStock.groupBy({ by: ["storeId"], _sum: { qty: true } }),
    prisma.storeStock.groupBy({ by: ["storeId"], where: { qty: { gt: 0 } }, _count: { productId: true } }),
  ]);
  const unidades = new Map(sumas.map((s) => [s.storeId, s._sum.qty ?? 0]));
  const productos = new Map(conStock.map((s) => [s.storeId, s._count.productId]));
  const iniciales: TiendaAdmin[] = tiendas.map(({ province, municipality, lat, lng, createdAt, updatedAt, ...x }) => {
    void createdAt; void updatedAt;
    return {
      ...x, lat: lat == null ? null : Number(lat), lng: lng == null ? null : Number(lng),
      provinceName: province.name, municipalityName: municipality.name,
      unidades: unidades.get(x.id) ?? 0, productos: productos.get(x.id) ?? 0,
    };
  });
  return <TiendasAdmin iniciales={iniciales} puedeMover={can(u, "products")} />;
}
