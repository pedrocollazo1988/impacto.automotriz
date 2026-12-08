// Cálculo del resumen de ventas. Funciones puras sobre los pedidos ya leídos de
// la base (MySQL): sin SQL propio, así no depende del motor y se prueba sin BD.
//
// Reglas de la tienda:
// - Un pedido cuenta como ingreso cuando está cobrado (paid) y no cancelado.
// - El pedido entra en el periodo por su fecha de creación.
// - «Pendiente de cobro» = pedidos en PENDING_PAYMENT sin cobrar.
// - Las unidades y los productos se cuentan en pedidos no cancelados.

export const ZONA = "America/Havana";
export const ESTADOS_FLUJO = ["PENDING_PAYMENT", "PAID", "PREPARING", "SHIPPED", "DELIVERED", "CANCELED"] as const;

export type PedidoVenta = {
  id: string;
  number: number;
  createdAt: Date;
  status: string;
  paid: boolean;
  totalUsd: number;
  discountUsd: number;
  shippingUsd: number;
  payment: string;
  delivery: string | null;
  province: string | null;
  customerName: string;
  items: { productId: number; name: string; qty: number; unitUsd: number; category: string }[];
};

export type Kpis = {
  revenue: number;
  orders: number;
  paidOrders: number;
  ticket: number;
  pendingUsd: number;
  pendingCount: number;
  units: number;
  canceled: number;
  cancelRate: number;
  conversion: number;
  discount: number;
};

export type Grupo = { label: string; usd: number; count: number };
export type Punto = { key: string; label: string; revenue: number; orders: number };

export type Resumen = {
  kpis: Kpis;
  serie: Punto[];
  granularidad: "dia" | "mes";
  porEstado: { status: string; count: number; usd: number }[];
  porPago: Grupo[];
  porEntrega: Grupo[];
  porProvincia: Grupo[];
  porCategoria: Grupo[];
  productos: { productId: number; name: string; units: number; usd: number }[];
  porDiaSemana: number[];
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Fecha local de Cuba como «AAAA-MM-DD». */
export function diaLocal(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Día de la semana en Cuba (0 = domingo). */
function diaSemana(d: Date): number {
  const w = new Intl.DateTimeFormat("en-US", { timeZone: ZONA, weekday: "short" }).format(d);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(w);
}

export const esIngreso = (o: Pick<PedidoVenta, "paid" | "status">) => o.paid && o.status !== "CANCELED";

export function calcularKpis(pedidos: PedidoVenta[]): Kpis {
  let revenue = 0, paidOrders = 0, pendingUsd = 0, pendingCount = 0, units = 0, canceled = 0, discount = 0;
  for (const o of pedidos) {
    if (esIngreso(o)) { revenue += o.totalUsd; paidOrders++; discount += o.discountUsd; }
    if (o.status === "PENDING_PAYMENT" && !o.paid) { pendingUsd += o.totalUsd; pendingCount++; }
    if (o.status === "CANCELED") canceled++;
    else units += o.items.reduce((s, i) => s + i.qty, 0);
  }
  const orders = pedidos.length;
  return {
    revenue: r2(revenue),
    orders,
    paidOrders,
    ticket: paidOrders ? r2(revenue / paidOrders) : 0,
    pendingUsd: r2(pendingUsd),
    pendingCount,
    units,
    canceled,
    cancelRate: orders ? canceled / orders : 0,
    conversion: orders ? paidOrders / orders : 0,
    discount: r2(discount),
  };
}

function agrupar(pedidos: PedidoVenta[], clave: (o: PedidoVenta) => string, soloIngreso: boolean): Grupo[] {
  const m = new Map<string, Grupo>();
  for (const o of pedidos) {
    if (soloIngreso ? !esIngreso(o) : o.status === "CANCELED") continue;
    const k = clave(o);
    const g = m.get(k) ?? { label: k, usd: 0, count: 0 };
    g.count++;
    if (esIngreso(o)) g.usd += o.totalUsd;
    m.set(k, g);
  }
  return [...m.values()].map((g) => ({ ...g, usd: r2(g.usd) })).sort((a, b) => b.usd - a.usd || b.count - a.count);
}

/** Días (o meses, si el periodo pasa de 120 días) entre inicio y fin, ambos en hora de Cuba. */
export function cubetas(inicio: Date, fin: Date, lang = "es"): { granularidad: "dia" | "mes"; claves: { key: string; label: string }[] } {
  const dias = (fin.getTime() - inicio.getTime()) / 864e5;
  const granularidad = dias > 120 ? "mes" : "dia";
  const loc = lang === "en" ? "en-US" : "es-ES";
  const claves: { key: string; label: string }[] = [];
  const vistos = new Set<string>();
  // Se avanza de 12 en 12 horas para no saltarse días con el cambio de hora.
  for (let t = inicio.getTime(); t < fin.getTime(); t += 12 * 3600e3) {
    const d = new Date(t);
    const dia = diaLocal(d);
    const key = granularidad === "mes" ? dia.slice(0, 7) : dia;
    if (vistos.has(key)) continue;
    vistos.add(key);
    const label = granularidad === "mes"
      ? new Intl.DateTimeFormat(loc, { timeZone: ZONA, month: "short", year: "2-digit" }).format(d)
      : new Intl.DateTimeFormat(loc, { timeZone: ZONA, day: "2-digit", month: "short" }).format(d);
    claves.push({ key, label });
  }
  return { granularidad, claves };
}

export function resumirVentas(pedidos: PedidoVenta[], inicio: Date, fin: Date, opts: { lang?: string; sinEntrega?: string; otros?: string } = {}): Resumen {
  const { granularidad, claves } = cubetas(inicio, fin, opts.lang);
  const serie = new Map<string, Punto>(claves.map((c) => [c.key, { ...c, revenue: 0, orders: 0 }]));
  const porDiaSemana = [0, 0, 0, 0, 0, 0, 0];
  const estados = new Map<string, { status: string; count: number; usd: number }>(ESTADOS_FLUJO.map((s) => [s, { status: s, count: 0, usd: 0 }]));
  const productos = new Map<number, { productId: number; name: string; units: number; usd: number }>();
  const categorias = new Map<string, Grupo>();

  for (const o of pedidos) {
    const dia = diaLocal(o.createdAt);
    const p = serie.get(granularidad === "mes" ? dia.slice(0, 7) : dia);
    if (p) {
      p.orders++;
      if (esIngreso(o)) p.revenue += o.totalUsd;
    }
    porDiaSemana[diaSemana(o.createdAt)]++;
    const e = estados.get(o.status) ?? { status: o.status, count: 0, usd: 0 };
    e.count++;
    e.usd += o.totalUsd;
    estados.set(o.status, e);
    if (o.status === "CANCELED") continue;
    for (const i of o.items) {
      const pr = productos.get(i.productId) ?? { productId: i.productId, name: i.name, units: 0, usd: 0 };
      pr.units += i.qty;
      if (esIngreso(o)) pr.usd += i.qty * i.unitUsd;
      productos.set(i.productId, pr);
      if (esIngreso(o)) {
        const c = categorias.get(i.category) ?? { label: i.category, usd: 0, count: 0 };
        c.usd += i.qty * i.unitUsd;
        c.count += i.qty;
        categorias.set(i.category, c);
      }
    }
  }

  const sinEntrega = opts.sinEntrega ?? "—";
  return {
    kpis: calcularKpis(pedidos),
    serie: [...serie.values()].map((p) => ({ ...p, revenue: r2(p.revenue) })),
    granularidad,
    porEstado: [...estados.values()].map((e) => ({ ...e, usd: r2(e.usd) })),
    porPago: agrupar(pedidos, (o) => o.payment || sinEntrega, false),
    porEntrega: agrupar(pedidos, (o) => o.delivery || sinEntrega, false),
    porProvincia: agrupar(pedidos, (o) => o.province || sinEntrega, false),
    porCategoria: [...categorias.values()].map((c) => ({ ...c, usd: r2(c.usd) })).sort((a, b) => b.usd - a.usd),
    productos: [...productos.values()].map((p) => ({ ...p, usd: r2(p.usd) })).sort((a, b) => b.units - a.units || b.usd - a.usd),
    porDiaSemana,
  };
}

/** Variación relativa entre dos cifras; null si no hay base para comparar. */
export function variacion(actual: number, anterior: number): number | null {
  if (!anterior) return actual ? null : 0;
  return (actual - anterior) / anterior;
}

export type Periodo = { clave: string; inicio: Date; fin: Date; anteriorInicio: Date; anteriorFin: Date; desde: string; hasta: string };

/** Medianoche de Cuba del día «AAAA-MM-DD» como instante UTC. */
export function medianocheCuba(dia: string): Date {
  const [y, m, d] = dia.split("-").map(Number);
  // Cuba está en UTC-5 (invierno) o UTC-4 (verano): se prueba el desfase real.
  for (const h of [5, 4]) {
    const t = new Date(Date.UTC(y, m - 1, d, h));
    if (diaLocal(t) === dia && diaLocal(new Date(t.getTime() - 1)) !== dia) return t;
  }
  return new Date(Date.UTC(y, m - 1, d, 5));
}

const sumarDias = (dia: string, n: number) => {
  const [y, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** Interpreta ?p=7|30|90|365|ytd|custom&desde=&hasta= y calcula el periodo anterior de igual duración. */
export function periodoDe(p: string | undefined, desde: string | undefined, hasta: string | undefined, ahora = new Date()): Periodo {
  const hoy = diaLocal(ahora);
  const valida = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);
  let clave = p ?? "30";
  let d: string;
  let h = hoy;
  if (clave === "custom" && valida(desde) && valida(hasta)) {
    d = valida(desde)!;
    h = valida(hasta)!;
    if (d > h) [d, h] = [h, d];
  } else if (clave === "ytd") {
    d = `${hoy.slice(0, 4)}-01-01`;
  } else {
    const n = [7, 30, 90, 365].includes(Number(clave)) ? Number(clave) : 30;
    clave = String(n);
    d = sumarDias(hoy, -(n - 1));
  }
  const inicio = medianocheCuba(d);
  const fin = medianocheCuba(sumarDias(h, 1));
  const largo = fin.getTime() - inicio.getTime();
  return { clave, inicio, fin, anteriorInicio: new Date(inicio.getTime() - largo), anteriorFin: inicio, desde: d, hasta: h };
}
