import { prisma } from "./prisma";

const r2 = (n: number) => Math.round(n * 100) / 100;
export type CartInput = { productId: number; variantId?: number | null; qty: number };
type LineaBase = { productId: number; variantId: number | null; qty: number; totalUsd: number };
export type CartLineDisponible = LineaBase & {
  disponible: true;
  slug: string;
  name: string;
  /** Nombre en inglés escrito en el panel; nulo = la web usa el español. */
  nameEn: string | null;
  image: string | null;
  unitUsd: number;
  stock: number;
  ok: boolean;
};
/** El producto o la variante ya no están en el catálogo activo: solo se puede quitar. */
export type CartLineNoDisponible = LineaBase & {
  disponible: false;
  /** Nombre y foto se rellenan si el producto sigue en la base aunque no se venda. */
  slug: string | null;
  name: string | null;
  nameEn: string | null;
  image: string | null;
  unitUsd: 0;
  stock: 0;
  ok: false;
  totalUsd: 0;
};
export type CartLine = CartLineDisponible | CartLineNoDisponible;

// Precios y existencias SIEMPRE desde la base de datos (nunca del navegador).
// Producto con variantes activas → hay que elegir una variante; sin variantes → no admite variantId.
export async function priceCart(items: CartInput[]) {
  const entries = new Map<string, { productId: number; variantId: number | null; qty: number }>();
  for (const i of items) {
    const k = `${i.productId}:${i.variantId ?? 0}`; const e = entries.get(k);
    e ? (e.qty += i.qty) : entries.set(k, { productId: i.productId, variantId: i.variantId ?? null, qty: i.qty });
  }
  // Se buscan también los productos ya retirados (sin `active`): así el carrito
  // puede enseñar su nombre y su foto en vez de un «Producto #N» anónimo.
  const prods = await prisma.product.findMany({ where: { id: { in: [...new Set([...entries.values()].map((e) => e.productId))] } }, include: { variants: true } });
  // Cada entrada devuelve su línea aunque ya no se pueda comprar: el carrito
  // necesita verla para ofrecer el botón de quitarla. Si se omitiera, el
  // producto seguiría contando en el icono pero desaparecería de la vista.
  const lines: CartLine[] = [...entries.values()].map((e): CartLine => {
    const p = prods.find((x) => x.id === e.productId);
    const v = p && e.variantId ? p.variants.find((x) => x.id === e.variantId) : undefined;
    const activas = p ? p.variants.filter((x) => x.active) : [];
    // Falta el producto, la variante no existe o ya no se vende: se enseña igual.
    const disponible = !!p && p.active && (e.variantId ? !!v && v.active : activas.length === 0);
    if (!p || !disponible) {
      return {
        productId: e.productId, variantId: v?.id ?? e.variantId, qty: e.qty, totalUsd: 0,
        disponible: false, ok: false, unitUsd: 0, stock: 0,
        slug: p?.slug ?? null, name: p ? (v ? `${p.name} — ${v.name}` : p.name) : null,
        nameEn: p ? (v ? (p.nameEn ? `${p.nameEn} — ${v.name}` : null) : p.nameEn) : null,
        image: p ? (v?.image ?? p.images[0] ?? null) : null,
      };
    }
    const unit = Number(v?.priceUsd ?? p.priceUsd);
    const stock = v ? Math.min(v.stock, p.stock) : p.stock;
    return {
      productId: p.id, variantId: v?.id ?? null, qty: e.qty, totalUsd: r2(unit * e.qty),
      disponible: true, slug: p.slug, name: v ? `${p.name} — ${v.name}` : p.name,
      nameEn: v ? (p.nameEn ? `${p.nameEn} — ${v.name}` : null) : p.nameEn,
      image: v?.image ?? p.images[0] ?? null, unitUsd: unit, stock, ok: stock >= e.qty,
    };
  });
  return { lines, subtotalUsd: r2(lines.reduce((s, l) => s + l.totalUsd, 0)), allOk: lines.length > 0 && lines.every((l) => l.disponible && l.ok) };
}
export const usd = (n: number) => `${n.toFixed(2)} USD`;
