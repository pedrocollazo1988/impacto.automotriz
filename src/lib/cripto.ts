// Cobro en USDT/USDC a la wallet de la tienda, sin intermediarios. Aquí están
// las reglas puras (redes, contratos, importes y lectura de respuestas de la
// blockchain) para poder probarlas sin red ni base de datos. Las llamadas a la
// red y a la base viven en src/lib/cripto-server.ts.
//
// Por qué así: los procesadores cripto (Coinbase Commerce, NOWPayments,
// CoinGate, BitPay…) no aceptan comercios de Cuba. Cobrando en la wallet propia
// la web solo lee la blockchain, que es pública, y no depende de nadie.

export type RedId = "tron" | "bsc" | "polygon";
export type TokenId = "USDT" | "USDC";

export type Contrato = { token: TokenId; address: string; decimals: number };

export type Red = {
  id: RedId;
  nombre: string;
  /** Nombre del estándar que ven los clientes en su wallet o exchange. */
  estandar: string;
  /** Campo de la configuración del método con la dirección de la tienda. */
  campo: string;
  contratos: Contrato[];
  /** Confirmaciones de bloque que se esperan antes de dar el pago por bueno. */
  confirmaciones: number;
  explorador: (tx: string) => string;
  /** RPC público por defecto (solo redes EVM). */
  rpc?: string;
};

export const REDES: Record<RedId, Red> = {
  tron: {
    id: "tron",
    nombre: "Tron",
    estandar: "TRC20",
    campo: "walletTron",
    // Circle dejó de emitir USDC en Tron en 2024: aquí solo USDT.
    contratos: [{ token: "USDT", address: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", decimals: 6 }],
    confirmaciones: 19,
    explorador: (tx) => `https://tronscan.org/#/transaction/${tx}`,
  },
  bsc: {
    id: "bsc",
    nombre: "BNB Smart Chain",
    estandar: "BEP20",
    campo: "walletBsc",
    contratos: [
      { token: "USDT", address: "0x55d398326f99059ff775485246999027b3197955", decimals: 18 },
      { token: "USDC", address: "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d", decimals: 18 },
    ],
    confirmaciones: 15,
    explorador: (tx) => `https://bscscan.com/tx/${tx}`,
    rpc: "https://bsc-dataseed.bnbchain.org",
  },
  polygon: {
    id: "polygon",
    nombre: "Polygon",
    estandar: "Polygon (POS)",
    campo: "walletPolygon",
    contratos: [
      { token: "USDT", address: "0xc2132d05d31c914a87c6611c10748aeb04b58e8f", decimals: 6 },
      { token: "USDC", address: "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359", decimals: 6 },
      // USDC.e (puente antiguo): muchas wallets lo siguen mostrando como «USDC».
      { token: "USDC", address: "0x2791bca1f2de4661ed88a30c99a7a9449aa84174", decimals: 6 },
    ],
    confirmaciones: 30,
    explorador: (tx) => `https://polygonscan.com/tx/${tx}`,
    rpc: "https://polygon-bor-rpc.publicnode.com",
  },
};

export const RED_IDS = Object.keys(REDES) as RedId[];
export const esRed = (v: unknown): v is RedId => typeof v === "string" && v in REDES;
export const esToken = (v: unknown): v is TokenId => v === "USDT" || v === "USDC";

const TRON = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
const EVM = /^0x[0-9a-fA-F]{40}$/;

/** Formato de la dirección según la red (no comprueba la suma de control). */
export function direccionValida(red: RedId, dir: string): boolean {
  return red === "tron" ? TRON.test(dir.trim()) : EVM.test(dir.trim());
}

export function txValido(red: RedId, tx: string): boolean {
  const t = tx.trim();
  return red === "tron" ? /^(0x)?[0-9a-fA-F]{64}$/.test(t) : /^0x[0-9a-fA-F]{64}$/.test(t);
}

export const normalizarTx = (red: RedId, tx: string) => {
  const t = tx.trim().toLowerCase();
  return red === "tron" ? t.replace(/^0x/, "") : t;
};

/** Tokens que el método acepta (por defecto, los dos). */
export function tokensAceptados(config: Record<string, string> | null | undefined): TokenId[] {
  const usdt = config?.aceptaUsdt !== "false";
  const usdc = config?.aceptaUsdc !== "false";
  const r: TokenId[] = [];
  if (usdt) r.push("USDT");
  if (usdc) r.push("USDC");
  return r;
}

export type OpcionCripto = { red: RedId; nombre: string; estandar: string; tokens: TokenId[]; direccion: string };

/** Redes y tokens que puede elegir el comprador, según lo configurado. */
export function opcionesDe(config: Record<string, string> | null | undefined): OpcionCripto[] {
  const tokens = tokensAceptados(config);
  return RED_IDS.flatMap((id) => {
    const red = REDES[id];
    const dir = (config?.[red.campo] ?? "").trim();
    if (!dir || !direccionValida(id, dir)) return [];
    const t = tokens.filter((tk) => red.contratos.some((c) => c.token === tk));
    return t.length ? [{ red: id, nombre: red.nombre, estandar: red.estandar, tokens: t, direccion: dir }] : [];
  });
}

export function contratosDe(red: RedId, token: TokenId): Contrato[] {
  return REDES[red].contratos.filter((c) => c.token === token);
}

// --- Importes ------------------------------------------------------------
// Todo se lleva en micro-unidades (6 decimales) con BigInt para no arrastrar
// errores de coma flotante. 1 USD = 1 000 000 micro.

export const MICRO = 1_000_000n;

export function aMicro(usd: number | string): bigint {
  const s = typeof usd === "number" ? usd.toFixed(6) : usd.trim();
  const neg = s.startsWith("-");
  const [ent, dec = ""] = s.replace(/^-/, "").split(".");
  const v = BigInt(ent || "0") * MICRO + BigInt((dec + "000000").slice(0, 6));
  return neg ? -v : v;
}

export function deMicro(v: bigint): string {
  const neg = v < 0n;
  const a = neg ? -v : v;
  const ent = a / MICRO;
  const dec = (a % MICRO).toString().padStart(6, "0").replace(/0+$/, "");
  const cent = dec.length < 2 ? dec.padEnd(2, "0") : dec;
  return `${neg ? "-" : ""}${ent}.${cent}`;
}

/** Convierte un valor en la unidad mínima del token (wei, sun…) a micro-USD. */
export function rawAMicro(raw: bigint, decimals: number): bigint {
  if (decimals === 6) return raw;
  if (decimals > 6) return raw / 10n ** BigInt(decimals - 6);
  return raw * 10n ** BigInt(6 - decimals);
}

/**
 * Importe único del pedido: el total más los centavos más bajos que no use
 * otro cobro pendiente en la misma red y token. Así un pago se puede asociar
 * a su pedido solo por el importe. Casi siempre sale el total exacto.
 */
export function importeUnico(totalUsd: number, ocupados: Iterable<bigint>): bigint {
  const base = aMicro(totalUsd.toFixed(2));
  const usados = new Set<bigint>(ocupados);
  for (let c = 0n; c < 100n; c++) {
    const v = base + c * 10_000n;
    if (!usados.has(v)) return v;
  }
  throw new Error("Demasiados cobros pendientes con el mismo importe");
}

/** El importe recibido coincide con el esperado (al centavo, sin redondeos). */
export const coincide = (recibido: bigint, esperado: bigint) => {
  const d = recibido - esperado;
  return d >= 0n && d < 5_000n;
};

// --- Lectura de respuestas ----------------------------------------------

export type Transferencia = {
  tx: string;
  contrato: string;
  para: string;
  micro: bigint;
  /** Milisegundos desde 1970. */
  hora: number;
  confirmada: boolean;
};

type TronTrc20 = {
  transaction_id?: string;
  token_info?: { address?: string; decimals?: number };
  block_timestamp?: number;
  to?: string;
  type?: string;
  value?: string;
};

/** Respuesta de TronGrid /v1/accounts/{dir}/transactions/trc20 (solo confirmadas). */
export function leerTronGrid(json: unknown, direccion: string): Transferencia[] {
  const data = (json as { data?: TronTrc20[] })?.data;
  if (!Array.isArray(data)) return [];
  const ok = new Set(REDES.tron.contratos.map((c) => c.address));
  return data.flatMap((d) => {
    const contrato = d.token_info?.address ?? "";
    if (!ok.has(contrato) || d.to !== direccion || (d.type && d.type !== "Transfer") || !d.transaction_id) return [];
    let raw: bigint;
    try { raw = BigInt(d.value ?? "0"); } catch { return []; }
    const dec = REDES.tron.contratos.find((c) => c.address === contrato)!.decimals;
    return [{ tx: d.transaction_id.toLowerCase(), contrato, para: direccion, micro: rawAMicro(raw, dec), hora: Number(d.block_timestamp ?? 0), confirmada: true }];
  });
}

export const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

type Log = { address?: string; topics?: string[]; data?: string };

/** Transferencias de un recibo EVM (eth_getTransactionReceipt) hacia `direccion`. */
export function leerRecibo(red: RedId, recibo: unknown, direccion: string, hora: number, confirmada: boolean): Transferencia[] {
  const r = recibo as { status?: string; transactionHash?: string; logs?: Log[] } | null;
  if (!r || r.status !== "0x1" || !Array.isArray(r.logs)) return [];
  const destino = "0x" + direccion.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  return r.logs.flatMap((l) => {
    const contrato = (l.address ?? "").toLowerCase();
    const c = REDES[red].contratos.find((x) => x.address === contrato);
    if (!c || l.topics?.[0]?.toLowerCase() !== TRANSFER_TOPIC || l.topics?.[2]?.toLowerCase() !== destino) return [];
    let raw: bigint;
    try { raw = BigInt(l.data && l.data !== "0x" ? l.data : "0x0"); } catch { return []; }
    return [{ tx: (r.transactionHash ?? "").toLowerCase(), contrato, para: direccion.toLowerCase(), micro: rawAMicro(raw, c.decimals), hora, confirmada }];
  });
}

/** Suma lo recibido en un mismo tx (un pago puede venir en varios logs). */
export function totalRecibido(lista: Transferencia[], contratos: Contrato[]): bigint {
  const ok = new Set(contratos.map((c) => c.address));
  return lista.filter((t) => ok.has(t.contrato)).reduce((s, t) => s + t.micro, 0n);
}

/** Margen antes de la creación del pedido que se admite para un pago (relojes, zonas). */
export const MARGEN_MS = 15 * 60 * 1000;
