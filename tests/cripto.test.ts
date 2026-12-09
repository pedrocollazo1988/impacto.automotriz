import { describe, expect, it } from "vitest";
import {
  TRANSFER_TOPIC, aMicro, coincide, deMicro, direccionValida, importeUnico, leerRecibo, leerTronGrid, normalizarTx,
  opcionesDe, rawAMicro, tokensAceptados, totalRecibido, txValido, contratosDe,
} from "@/lib/cripto";
import { camposPendientes, datosPublicos, esCobroAutomatico, esCripto, estaOperativa } from "@/lib/pasarelas";

const TRON = "TQrY8tryqsYVCYS3MFbtffiPp2ccyn4STm";
const EVM = "0x1111111111111111111111111111111111111111";

describe("importes en micro-USD", () => {
  it("convierte sin errores de coma flotante", () => {
    expect(aMicro(0.1 + 0.2)).toBe(300_000n);
    expect(aMicro("123.45")).toBe(123_450_000n);
    expect(deMicro(123_450_000n)).toBe("123.45");
    expect(deMicro(123_000_000n)).toBe("123.00");
    expect(deMicro(1_234_567n)).toBe("1.234567");
  });

  it("pasa de la unidad del token a micro", () => {
    expect(rawAMicro(10n ** 18n * 5n, 18)).toBe(5_000_000n); // 5 USDT en BSC
    expect(rawAMicro(5_000_000n, 6)).toBe(5_000_000n);
  });

  it("elige el primer centavo libre", () => {
    expect(importeUnico(50, [])).toBe(50_000_000n);
    expect(importeUnico(50, [50_000_000n, 50_010_000n])).toBe(50_020_000n);
    expect(importeUnico(49.999, [])).toBe(50_000_000n);
  });

  it("coincide al centavo y no acepta de menos", () => {
    expect(coincide(50_010_000n, 50_010_000n)).toBe(true);
    expect(coincide(50_014_000n, 50_010_000n)).toBe(true);
    expect(coincide(50_020_000n, 50_010_000n)).toBe(false);
    expect(coincide(50_000_000n, 50_010_000n)).toBe(false);
  });
});

describe("direcciones y hashes", () => {
  it("valida el formato por red", () => {
    expect(direccionValida("tron", TRON)).toBe(true);
    expect(direccionValida("tron", EVM)).toBe(false);
    expect(direccionValida("bsc", EVM)).toBe(true);
    expect(direccionValida("polygon", "0x123")).toBe(false);
  });

  it("normaliza el hash", () => {
    const h = "A".repeat(64);
    expect(txValido("tron", h)).toBe(true);
    expect(txValido("bsc", h)).toBe(false);
    expect(txValido("bsc", "0x" + h)).toBe(true);
    expect(normalizarTx("tron", "0x" + h)).toBe("a".repeat(64));
  });
});

describe("opciones del método", () => {
  it("solo redes con wallet válida y tokens aceptados", () => {
    const op = opcionesDe({ walletTron: TRON, walletBsc: "malo", walletPolygon: EVM, aceptaUsdc: "false" });
    expect(op.map((o) => [o.red, o.tokens])).toEqual([["tron", ["USDT"]], ["polygon", ["USDT"]]]);
    expect(tokensAceptados({})).toEqual(["USDT", "USDC"]);
  });

  it("Tron no ofrece USDC", () => {
    expect(opcionesDe({ walletTron: TRON, aceptaUsdt: "false" })).toEqual([]);
  });

  it("el driver cripto exige al menos una wallet y no enseña datos sueltos", () => {
    const base = { provider: "cripto" as const, enabled: true, archived: false };
    expect(estaOperativa({ ...base, config: {} }, null)).toBe(false);
    expect(camposPendientes({ ...base, config: {} }, null)).toHaveLength(1);
    expect(estaOperativa({ ...base, config: { walletBsc: EVM } }, null)).toBe(true);
    expect(datosPublicos({ provider: "cripto", config: { walletBsc: EVM } })).toEqual([]);
    expect(esCripto({ provider: "cripto" })).toBe(true);
    expect(esCobroAutomatico({ provider: "cripto" })).toBe(false);
  });
});

describe("lectura de la blockchain", () => {
  it("TronGrid: solo USDT oficial hacia la wallet", () => {
    const json = {
      data: [
        { transaction_id: "AB", token_info: { address: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", decimals: 6 }, block_timestamp: 1000, to: TRON, type: "Transfer", value: "25010000" },
        { transaction_id: "CD", token_info: { address: "TFalsoFalsoFalsoFalsoFalsoFalsoFa", decimals: 6 }, block_timestamp: 1000, to: TRON, type: "Transfer", value: "25010000" },
        { transaction_id: "EF", token_info: { address: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", decimals: 6 }, block_timestamp: 1000, to: "Totra", type: "Transfer", value: "1" },
      ],
    };
    const t = leerTronGrid(json, TRON);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ tx: "ab", micro: 25_010_000n, confirmada: true });
    expect(leerTronGrid({ error: "x" }, TRON)).toEqual([]);
  });

  it("recibo EVM: suma los Transfer del token correcto hacia la wallet", () => {
    const destino = "0x" + EVM.slice(2).padStart(64, "0");
    const recibo = {
      status: "0x1",
      transactionHash: "0xABC",
      logs: [
        { address: "0x55d398326f99059fF775485246999027B3197955", topics: [TRANSFER_TOPIC, "0x0", destino], data: "0x" + (10n ** 18n * 30n).toString(16) },
        { address: "0xdeadbeef00000000000000000000000000000000", topics: [TRANSFER_TOPIC, "0x0", destino], data: "0x1" },
        { address: "0x55d398326f99059fF775485246999027B3197955", topics: [TRANSFER_TOPIC, "0x0", "0x" + "2".repeat(64)], data: "0x1" },
      ],
    };
    const t = leerRecibo("bsc", recibo, EVM, 5, true);
    expect(t).toHaveLength(1);
    expect(totalRecibido(t, contratosDe("bsc", "USDT"))).toBe(30_000_000n);
    expect(totalRecibido(t, contratosDe("bsc", "USDC"))).toBe(0n);
    expect(leerRecibo("bsc", { ...recibo, status: "0x0" }, EVM, 5, true)).toEqual([]);
  });
});
