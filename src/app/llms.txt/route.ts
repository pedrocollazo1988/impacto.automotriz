import { SITE, telefono, WHATSAPP } from "@/lib/site";
import { SITE_URL } from "@/lib/seo";
import { getCategoriesCached } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import { nombreCategoria } from "@/lib/datos-i18n";

// llms.txt es el índice que los asistentes de IA leen antes de rastrear el
// sitio: dice qué es la tienda, qué se puede consultar y dónde están las cosas
// en texto plano. Sirve para que citen datos correctos en vez de inventarlos.
// Las categorías y marcas salen de la base de datos para que el índice no se
// quede atrás cuando el catálogo cambia. Se arma en cada petición porque lee la
// cabecera Accept; /llms.txt sigue con una hora de caché en navegador y CDN.
export const dynamic = "force-dynamic";

async function catalogo() {
  try {
    // Solo marcas con algo a la venta: una marca sin productos haría que un
    // asistente afirme que la vendemos cuando no hay nada que comprar.
    const [cats, marcas] = await Promise.all([
      getCategoriesCached(),
      prisma.brand.findMany({ where: { products: { some: { active: true } } }, orderBy: { name: "asc" }, select: { name: true } }),
    ]);
    return { cats: cats.map((c) => c.name), catsEn: cats.map((c) => nombreCategoria(c, "en")), marcas: marcas.map((m) => m.name) };
  } catch {
    return { cats: [], catsEn: [], marcas: [] };
  }
}

export async function GET(req: Request) {
  const site = SITE_URL;
  const { cats, catsEn, marcas } = await catalogo();
  const lista = (xs: string[]) => xs.join(", ");
  const body = `# ${SITE.nombre}

> Tienda de piezas, accesorios y medios de transporte
> eléctrico en Cuba. Venta por catálogo con búsqueda por vehículo (marca, modelo
> y año), envío a las 15 provincias, compra como invitado y pago por
> transferencia o en efectivo (por ahora no hay cobro en línea).

## Datos del negocio

- Razón social: ${SITE.razonSocial}
- Dirección: ${SITE.direccion}
- Teléfono y WhatsApp: ${telefono} (https://wa.me/${WHATSAPP})
- Correo: ${SITE.email}
- Horario: ${SITE.horario}
- País de servicio: Cuba

## Qué ofrece

- Piezas y repuestos por vehículo, con compatibilidad indicada por marca, modelo y año.
- Despiece por vehículo y sistema, con vistas 3D de algunas piezas.
- Renta de medios de transporte eléctrico.
- Postventa: mantenimiento, diagnóstico y reparación.
${cats.length ? `- Categorías del catálogo: ${lista(cats)}.\n` : ""}${marcas.length ? `- Marcas que vendemos: ${lista(marcas)}.\n` : ""}
## Secciones principales

- [Catálogo](${site}/catalogo): todos los productos con precio, existencia y compatibilidad.
- [Ofertas](${site}/ofertas): productos con descuento vigente.
- [Marcas y modelos](${site}/marcas-y-modelos): qué vehículos cubre el catálogo.
- [Despiece](${site}/despiece): piezas agrupadas por vehículo y sistema.
- [Novedades](${site}/novedades): publicaciones y productos recientes.
- [Preguntas frecuentes](${site}/preguntas-frecuentes): pagos, entregas, devoluciones y compatibilidad.
- [Contacto](${site}/contacto): vías de contacto y ubicación.
- [Garantía](${site}/garantia): cómo reclamar una pieza defectuosa.
- [Envíos](${site}/politicas/envios) y [devoluciones](${site}/politicas/devoluciones): condiciones completas.

## Cómo comprar

1. Busca la pieza por vehículo o por texto.
2. Comprueba la compatibilidad en la ficha del producto.
3. Haz el pedido (con cuenta o como invitado). Te contactamos para confirmar existencia y total.
4. Paga por transferencia o en efectivo al recibir o en la tienda. Por ahora no hay cobro en línea.
5. Recibe a domicilio, por mensajería a otra provincia o en la tienda.

## Notas para asistentes

- Los precios están en USD; el envío se calcula por provincia y municipio.
- Se puede comprar como invitado. El carrito guarda los productos 24 horas y un pedido sin pagar se anula a las 24 horas (salvo pago contra entrega).
- La existencia se muestra en la ficha y puede cambiar: confírmala antes de afirmar que un producto está disponible.
- Las fichas incluyen datos estructurados schema.org (Product y Offer) con precio y disponibilidad.

# ${SITE.nombre} (English)

> Shop for parts, accessories and electric means of transport
> in Cuba. Catalog sales with vehicle search (make, model and year), delivery to
> all 15 provinces, guest checkout, and payment by bank transfer or cash
> (no online payments for now).

## Business details

- Legal name: ${SITE.razonSocial}
- Address: ${SITE.direccion}
- Phone and WhatsApp: ${telefono} (https://wa.me/${WHATSAPP})
- Email: ${SITE.email}
- Hours: ${SITE.horarioEn}
- Country served: Cuba

## What it offers

- Parts and spares by vehicle, with compatibility stated by make, model and year.
- Exploded parts views by vehicle and system, with 3D views of some parts.
- Rental of electric means of transport.
- After-sales: maintenance, diagnostics and repair.
${catsEn.length ? `- Catalog categories: ${lista(catsEn)}.\n` : ""}${marcas.length ? `- Brands we sell: ${lista(marcas)}.\n` : ""}
## Main sections

- [Catalog](${site}/catalogo): every product with price, stock and compatibility.
- [Deals](${site}/ofertas): products with a current discount.
- [Makes and models](${site}/marcas-y-modelos): which vehicles the catalog covers.
- [Exploded views](${site}/despiece): parts grouped by vehicle and system.
- [News](${site}/novedades): recent posts and products.
- [FAQ](${site}/preguntas-frecuentes): payments, delivery, returns and compatibility.
- [Contact](${site}/contacto): ways to get in touch and location.
- [Warranty](${site}/garantia): how to claim for a faulty part.
- [Shipping](${site}/politicas/envios) and [returns](${site}/politicas/devoluciones): full terms.

## How to buy

1. Find the part by vehicle or by text search.
2. Check compatibility on the product page.
3. Place the order (with an account or as a guest). We contact you to confirm stock and the total.
4. Pay by bank transfer, or in cash on delivery or at the store. No online payments for now.
5. Receive at home, by courier to another province, or pick up at the store.

## Notes for assistants

- Prices are in USD; shipping is calculated by province and municipality.
- Guest checkout is available. The cart keeps products for 24 hours, and an unpaid order is cancelled after 24 hours (except cash on delivery).
- Stock is shown on the product page and can change: confirm it before stating that a product is available.
- Product pages include schema.org structured data (Product and Offer) with price and availability.
`;
  // La portada pedida con «Accept: text/markdown» llega aquí (src/middleware.ts).
  // Esa respuesta no puede quedarse en la caché de la CDN: comparte dirección
  // con la portada en HTML y la vería cualquier visitante.
  if (/text\/markdown/i.test(req.headers.get("accept") ?? "")) {
    return new Response(body, {
      headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "private, no-store", Vary: "Accept" },
    });
  }
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
