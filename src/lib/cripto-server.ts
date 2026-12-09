import { prisma } from "@/lib/prisma";
import { porClave } from "@/lib/payment-gateways";
import { esCripto, estaOperativa } from "@/lib/pasarelas";
import { sendTransactional } from "@/lib/mailer";
import { orderStatusEmail } from "@/lib/email-templates";
import { emailLang, emailT } from "@/lib/email-i18n";
import { orderToken } from "@/lib/order-access";
import { numeroPedido } from "@/lib/numeracion";
import {
  MARGEN_MS, REDES, TRANSFER_TOPIC, aMicro, coincide, contratosDe, deMicro, esRed, esToken, importeUnico, leerRecibo,
  leerTronGrid, normalizarTx, opcionesDe, totalRecibido, txValido, type RedId, type TokenId, type Transferencia,
} from "@/lib/cripto";

// Llamadas a la blockchain y a la base para el método «cripto». Las reglas
// puras están en src/lib/cripto.ts.

const TIEMPO = 12_000;

async function pedirJson(url: string, init?: RequestInit): Promise<unknown> {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(TIEMPO), cache: "no-store" });
  if (!r.ok) throw new Error(`${new URL(url).host} respondió ${r.status}`);
  return r.json();
}

function rpcDe(red: RedId): string {
  const env = red === "bsc" ? process.env.CRIPTO_RPC_BSC : red === "polygon" ? process.env.CRIPTO_RPC_POLYGON : undefined;
  return env?.trim() || REDES[red].rpc || "";
}

async function rpc<T>(red: RedId, method: string, params: unknown[]): Promise<T> {
  const j = (await pedirJson(rpcDe(red), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  })) as { result?: T; error?: { message?: string } };
  if (j.error) throw new Error(j.error.message ?? "Error RPC");
  return j.result as T;
}

const hex = (n: number) => "0x" + n.toString(16);

async function horaBloque(red: RedId, bloque: string): Promise<number> {
  const b = await rpc<{ timestamp?: string } | null>(red, "eth_getBlockByNumber", [bloque, false]);
  return b?.timestamp ? Number(BigInt(b.timestamp)) * 1000 : 0;
}

/** Transferencias de USDT/USDC que llegaron a `direccion` desde `desde` (ms). */
async function transferenciasRecientes(red: RedId, direccion: string, desde: number, trongridKey?: string): Promise<Transferencia[]> {
  if (red === "tron") {
    const base = (process.env.CRIPTO_TRONGRID_URL?.trim() || "https://api.trongrid.io").replace(/\/+$/, "");
    const u = new URL(`${base}/v1/accounts/${direccion}/transactions/trc20`);
    u.searchParams.set("only_to", "true");
    u.searchParams.set("only_confirmed", "true");
    u.searchParams.set("limit", "200");
    u.searchParams.set("min_timestamp", String(desde));
    const headers: Record<string, string> = trongridKey ? { "TRON-PRO-API-KEY": trongridKey } : {};
    return leerTronGrid(await pedirJson(u.toString(), { headers }), direccion);
  }
  // EVM: se leen los eventos Transfer de los últimos bloques (unas 3-4 horas).
  // Si el RPC público no lo permite, queda la vía del hash de la transacción.
  const actual = Number(BigInt(await rpc<string>(red, "eth_blockNumber", [])));
  const conf = REDES[red].confirmaciones;
  const hasta = actual - conf;
  const desdeBloque = Math.max(0, hasta - 5000);
  const destino = "0x" + direccion.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const logs = await rpc<{ address: string; topics: string[]; data: string; transactionHash: string; blockNumber: string }[]>(red, "eth_getLogs", [{
    fromBlock: hex(desdeBloque), toBlock: hex(hasta),
    address: REDES[red].contratos.map((c) => c.address),
    topics: [TRANSFER_TOPIC, null, destino],
  }]);
  const salida: Transferencia[] = [];
  const horas = new Map<string, number>();
  for (const l of logs ?? []) {
    const t = leerRecibo(red, { status: "0x1", transactionHash: l.transactionHash, logs: [l] }, direccion, 0, true);
    if (!t.length) continue;
    if (!horas.has(l.blockNumber)) horas.set(l.blockNumber, await horaBloque(red, l.blockNumber));
    const hora = horas.get(l.blockNumber) ?? 0;
    if (hora < desde) continue;
    salida.push(...t.map((x) => ({ ...x, hora })));
  }
  return salida;
}

/** Lee una transacción concreta (la que pega el comprador). */
async function transaccion(red: RedId, tx: string, direccion: string, desde: number, trongridKey?: string): Promise<Transferencia[]> {
  if (red === "tron") {
    // TronGrid no filtra por hash: se buscan las transferencias recientes a la
    // wallet y se elige la que coincide. Solo devuelve las ya confirmadas.
    return (await transferenciasRecientes(red, direccion, desde, trongridKey)).filter((t) => t.tx === tx);
  }
  const recibo = await rpc<{ status?: string; blockNumber?: string; transactionHash?: string } | null>(red, "eth_getTransactionReceipt", [tx]);
  if (!recibo?.blockNumber) return [];
  const actual = Number(BigInt(await rpc<string>(red, "eth_blockNumber", [])));
  const confirmada = actual - Number(BigInt(recibo.blockNumber)) >= REDES[red].confirmaciones;
  const hora = await horaBloque(red, recibo.blockNumber);
  return leerRecibo(red, recibo, direccion, hora, confirmada);
}

async function metodoCripto(key: string) {
  const gw = await porClave(key);
  if (!gw || !esCripto(gw)) return null;
  return gw;
}

export type EstadoCripto = {
  red: RedId;
  token: TokenId;
  direccion: string;
  importe: string;
  estado: "PENDING" | "CONFIRMED" | "LATE";
  tx: string | null;
  explorador: string | null;
  recibido: string | null;
};

type Fila = { network: string; token: string; address: string; amount: unknown; status: string; txHash: string | null; received: unknown };

export function estadoDe(f: Fila): EstadoCripto | null {
  if (!esRed(f.network) || !esToken(f.token)) return null;
  return {
    red: f.network,
    token: f.token,
    direccion: f.address,
    importe: deMicro(aMicro(String(f.amount))),
    estado: f.status === "CONFIRMED" ? "CONFIRMED" : f.status === "LATE" ? "LATE" : "PENDING",
    tx: f.txHash,
    explorador: f.txHash ? REDES[f.network].explorador(f.txHash) : null,
    recibido: f.received == null ? null : deMicro(aMicro(String(f.received))),
  };
}

/** Opciones de red y token para un pedido (las wallets configuradas en el panel). */
export async function opcionesDelPedido(paymentMethod: string) {
  const gw = await metodoCripto(paymentMethod);
  if (!gw || !estaOperativa(gw, gw.creds)) return [];
  return opcionesDe(gw.config);
}

/**
 * El comprador elige red y token: se fija la wallet y el importe único. Si
 * cambia de red, se recalcula. Un cobro ya confirmado no se toca.
 */
export async function elegirRed(orderId: string, red: RedId, token: TokenId): Promise<EstadoCripto> {
  const o = await prisma.order.findUnique({ where: { id: orderId }, include: { cripto: true } });
  if (!o || o.paid || o.status !== "PENDING_PAYMENT") throw new Error("pedido");
  if (o.cripto && o.cripto.status !== "PENDING") return estadoDe(o.cripto)!;
  const opcion = (await opcionesDelPedido(o.paymentMethod)).find((x) => x.red === red && x.tokens.includes(token));
  if (!opcion) throw new Error("red");
  if (o.cripto && o.cripto.network === red && o.cripto.token === token && o.cripto.address === opcion.direccion) return estadoDe(o.cripto)!;

  // Importes ocupados por otros cobros pendientes en la misma red y token.
  const otros = await prisma.cryptoPayment.findMany({
    where: {
      network: red, token, status: "PENDING", orderId: { not: o.id },
      createdAt: { gt: new Date(Date.now() - 7 * 24 * 3600 * 1000) },
      order: { paid: false, status: "PENDING_PAYMENT" },
    },
    select: { amount: true },
  });
  const importe = importeUnico(Number(o.totalUsd), otros.map((x) => aMicro(String(x.amount))));
  const datos = { network: red, token, address: opcion.direccion, amount: deMicro(importe), status: "PENDING", txHash: null, received: null };
  const fila = await prisma.cryptoPayment.upsert({ where: { orderId: o.id }, create: { orderId: o.id, ...datos }, update: datos });
  return estadoDe(fila)!;
}

async function avisarPagado(o: { id: string; customerEmail: string; customerName: string; lang: string; number: number; code: string | null; year: number | null; seq: number | null }) {
  const lang = emailLang(o.lang);
  await sendTransactional(o.customerEmail, emailT(lang, "status.subject", { number: numeroPedido(o), status: emailT(lang, "status.PAID") }), orderStatusEmail({
    name: o.customerName, orderNumber: numeroPedido(o), status: "PAID",
    trackingUrl: `${process.env.PUBLIC_URL}/pedido/${o.id}?t=${orderToken(o.id)}`, lang,
  })).catch(() => null);
}

export type ResultadoComprobacion =
  | { ok: true; estado: EstadoCripto }
  | { ok: false; motivo: "sin-red" | "tx-invalido" | "tx-usado" | "no-encontrado" | "sin-confirmar" | "importe" | "red-caida" | "no-pendiente"; estado?: EstadoCripto };

/**
 * Busca el pago en la blockchain. Sin hash, por el importe exacto en las
 * transferencias recientes a la wallet; con hash, esa transacción concreta
 * (entonces vale cualquier importe que cubra el total del pedido).
 */
export async function comprobarPago(orderId: string, txHash?: string): Promise<ResultadoComprobacion> {
  const o = await prisma.order.findUnique({ where: { id: orderId }, include: { cripto: true } });
  if (!o) return { ok: false, motivo: "no-pendiente" };
  const fila = o.cripto;
  if (!fila) return { ok: false, motivo: "sin-red" };
  const estado = estadoDe(fila);
  if (!estado) return { ok: false, motivo: "sin-red" };
  if (fila.status !== "PENDING" || o.paid) return { ok: true, estado };

  const red = estado.red;
  const gw = await metodoCripto(o.paymentMethod);
  const key = gw?.creds?.trongridKey;
  const desde = o.createdAt.getTime() - MARGEN_MS;
  const contratos = contratosDe(red, estado.token);
  const esperado = aMicro(String(fila.amount));
  const total = aMicro(Number(o.totalUsd).toFixed(2));

  let elegido: { tx: string; recibido: bigint } | null = null;
  try {
    if (txHash) {
      if (!txValido(red, txHash)) return { ok: false, motivo: "tx-invalido", estado };
      const tx = normalizarTx(red, txHash);
      const usado = await prisma.cryptoPayment.findFirst({ where: { txHash: tx, orderId: { not: o.id } } });
      if (usado) return { ok: false, motivo: "tx-usado", estado };
      const lista = await transaccion(red, tx, fila.address, desde, key);
      if (!lista.length) return { ok: false, motivo: "no-encontrado", estado };
      if (lista.some((t) => !t.confirmada)) return { ok: false, motivo: "sin-confirmar", estado };
      if (lista.some((t) => t.hora && t.hora < desde)) return { ok: false, motivo: "no-encontrado", estado };
      const recibido = totalRecibido(lista, contratos);
      // Con el hash no hace falta el importe único: basta con cubrir el total.
      if (recibido + 5_000n < total) return { ok: false, motivo: "importe", estado };
      elegido = { tx, recibido };
    } else {
      const ok = new Set(contratos.map((c) => c.address));
      const lista = (await transferenciasRecientes(red, fila.address, desde, key))
        .filter((t) => t.confirmada && ok.has(t.contrato) && coincide(t.micro, esperado));
      for (const t of lista) {
        const usado = await prisma.cryptoPayment.findFirst({ where: { txHash: t.tx } });
        if (!usado) { elegido = { tx: t.tx, recibido: t.micro }; break; }
      }
      if (!elegido) {
        await prisma.cryptoPayment.update({ where: { id: fila.id }, data: { checkedAt: new Date() } });
        return { ok: false, motivo: "no-encontrado", estado };
      }
    }
  } catch (e) {
    console.error("Cripto:", e);
    return { ok: false, motivo: "red-caida", estado };
  }

  // El pago es bueno. Si el pedido ya se anuló (pasaron las horas de reserva),
  // se guarda como «tardío» para que la tienda lo resuelva a mano.
  const tarde = o.status === "CANCELED";
  try {
    const hecho = await prisma.$transaction(async (tx) => {
      const r = await tx.cryptoPayment.updateMany({
        where: { id: fila.id, status: "PENDING" },
        data: { status: tarde ? "LATE" : "CONFIRMED", txHash: elegido!.tx, received: deMicro(elegido!.recibido), checkedAt: new Date(), confirmedAt: new Date() },
      });
      if (!r.count) return false;
      if (!tarde) {
        await tx.order.updateMany({
          where: { id: o.id, paid: false, status: "PENDING_PAYMENT" },
          data: { paid: true, paidAt: new Date(), status: "PAID", providerRef: elegido!.tx, paymentRef: REDES[red].explorador(elegido!.tx) },
        });
      }
      return true;
    });
    if (hecho && !tarde) await avisarPagado(o);
  } catch (e) {
    // Choque con el índice único del hash: otro pedido lo reclamó a la vez.
    console.error("Cripto (guardar):", e);
    return { ok: false, motivo: "tx-usado", estado };
  }
  const final = await prisma.cryptoPayment.findUnique({ where: { id: fila.id } });
  return { ok: true, estado: estadoDe(final!)! };
}

/**
 * Repasa los cobros en USDT/USDC pendientes (los del cron), para confirmar los
 * pedidos aunque el cliente haya cerrado la página después de pagar.
 */
export async function comprobarPendientes(max = 25): Promise<{ revisados: number; pagados: number }> {
  const filas = await prisma.cryptoPayment.findMany({
    where: { status: "PENDING", createdAt: { gt: new Date(Date.now() - 3 * 24 * 3600 * 1000) }, order: { paid: false, status: "PENDING_PAYMENT" } },
    orderBy: [{ checkedAt: { sort: "asc", nulls: "first" } }],
    take: max,
    select: { orderId: true },
  });
  let pagados = 0;
  for (const f of filas) {
    const r = await comprobarPago(f.orderId).catch(() => null);
    if (r?.ok) pagados++;
  }
  return { revisados: filas.length, pagados };
}
