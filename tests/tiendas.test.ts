import { describe, expect, it } from "vitest";
import {
  cuadrar, leerCookieZona, leerReparto, nivelStock, normalizarWhatsapp, ordenPreferencia, pinDeTexto,
  repartir, slugTienda, TiendaBody, tiendasDeZona, type TiendaPublica,
} from "@/lib/tiendas";

const tienda = (id: number, provinceId: number, municipalityId: number, extra: Partial<TiendaPublica> = {}): TiendaPublica => ({
  id, slug: `t${id}`, name: `Tienda ${id}`, provinceId, provinceName: "P", municipalityId, municipalityName: "M",
  address: "Calle 1", reference: null, lat: null, lng: null, phone: null, phone2: null, whatsapp: null, email: null,
  hours: null, hoursEn: null, isMain: false, pickup: true, sortOrder: id, ...extra,
});

describe("zona del cliente", () => {
  it("la cookie solo admite un id numérico positivo", () => {
    expect(leerCookieZona("13")).toBe(13);
    expect(leerCookieZona(" 7 ")).toBe(7);
    for (const malo of [undefined, null, "", "0", "-3", "1e3", "13;drop", "<script>", "1234567"]) expect(leerCookieZona(malo)).toBeNull();
  });

  it("primero las tiendas del municipio, luego las de la provincia, si no ninguna", () => {
    const ts = [tienda(1, 2, 13, { isMain: true }), tienda(2, 3, 30), tienda(3, 3, 31)];
    expect(tiendasDeZona(ts, 13, 2)).toMatchObject({ alcance: "municipio", tiendas: [{ id: 1 }] });
    expect(tiendasDeZona(ts, 32, 3).alcance).toBe("provincia");
    expect(tiendasDeZona(ts, 32, 3).tiendas.map((x) => x.id)).toEqual([2, 3]);
    expect(tiendasDeZona(ts, 99, 9)).toEqual({ alcance: "ninguna", tiendas: [] });
  });
});

describe("reparto de una venta entre tiendas", () => {
  const ts = [tienda(1, 2, 13, { isMain: true, sortOrder: 0 }), tienda(2, 3, 30, { sortOrder: 1 }), tienda(3, 3, 31, { sortOrder: 2 })];

  it("ordena: preferidas, principal y el resto por orden del panel, sin repetir", () => {
    expect(ordenPreferencia(ts, [3])).toEqual([3, 1, 2]);
    expect(ordenPreferencia(ts, [1, 1, 99])).toEqual([1, 2, 3]);
    expect(ordenPreferencia(ts, [])).toEqual([1, 2, 3]);
  });

  it("llena primero la preferida y completa con las siguientes", () => {
    const hay = [{ storeId: 1, qty: 5 }, { storeId: 2, qty: 1 }, { storeId: 3, qty: 2 }];
    expect(repartir(2, hay, [3, 1, 2])).toEqual([{ storeId: 3, qty: 2 }]);
    expect(repartir(4, hay, [3, 1, 2])).toEqual([{ storeId: 3, qty: 2 }, { storeId: 1, qty: 2 }]);
    expect(repartir(8, hay, [2, 3, 1])).toEqual([{ storeId: 2, qty: 1 }, { storeId: 3, qty: 2 }, { storeId: 1, qty: 5 }]);
  });

  it("devuelve null si entre todas no alcanza", () => {
    expect(repartir(9, [{ storeId: 1, qty: 5 }, { storeId: 2, qty: 3 }], [1, 2])).toBeNull();
    expect(repartir(1, [{ storeId: 1, qty: -4 }], [1])).toBeNull();
  });
});

describe("cuadrar el total con las tiendas", () => {
  it("lo que sobra entra en la principal", () => {
    expect([...cuadrar(10, [{ storeId: 1, qty: 3 }, { storeId: 2, qty: 4 }], 1, [1, 2])]).toEqual([[1, 6]]);
    expect([...cuadrar(5, [], 1, [1])]).toEqual([[1, 5]]);
  });
  it("lo que falta se quita de la principal y luego de las demás, sin negativos", () => {
    expect([...cuadrar(4, [{ storeId: 1, qty: 3 }, { storeId: 2, qty: 4 }], 1, [1, 2])]).toEqual([[1, 0]]);
    const c = cuadrar(2, [{ storeId: 1, qty: 3 }, { storeId: 2, qty: 4 }], 1, [1, 2]);
    expect(Object.fromEntries(c)).toEqual({ 1: 0, 2: 2 });
  });
  it("si ya cuadra no cambia nada", () => {
    expect(cuadrar(7, [{ storeId: 1, qty: 3 }, { storeId: 2, qty: 4 }], 1, [1, 2]).size).toBe(0);
  });
});

describe("datos de la tienda", () => {
  it("lee el reparto guardado sin fiarse de su forma", () => {
    expect(leerReparto([{ storeId: 1, qty: 2 }, { storeId: "x", qty: 1 }, { storeId: 2, qty: 0 }])).toEqual([{ storeId: 1, qty: 2 }]);
    expect(leerReparto(null)).toBeNull();
    expect(leerReparto("[]")).toBeNull();
  });

  it("nivel de existencias", () => {
    expect(nivelStock(0)).toBe("agotado");
    expect(nivelStock(2)).toBe("pocas");
    expect(nivelStock(3)).toBe("pocas");
    expect(nivelStock(4)).toBe("disponible");
    expect(nivelStock(6, 5)).toBe("disponible");
  });

  it("WhatsApp: solo dígitos y 53 delante en números cubanos de 8 cifras", () => {
    expect(normalizarWhatsapp("+53 5 4099988")).toBe("5354099988");
    expect(normalizarWhatsapp("54099988")).toBe("5354099988");
    expect(normalizarWhatsapp("abc")).toBeNull();
    expect(normalizarWhatsapp("123")).toBeNull();
  });

  it("slug sin acentos ni símbolos", () => {
    expect(slugTienda("Tienda Güines · Centro")).toBe("tienda-guines-centro");
    expect(slugTienda("¡¡!!")).toBe("tienda");
  });

  it("pin: coordenadas o enlace de Google Maps; lo demás es inválido", () => {
    expect(pinDeTexto("22.8136, -82.7623")).toEqual({ lat: 22.8136, lng: -82.7623 });
    expect(pinDeTexto("https://www.google.com/maps/@22.81,-82.76,17z")).toEqual({ lat: 22.81, lng: -82.76 });
    expect(pinDeTexto("")).toBeNull();
    expect(pinDeTexto("cerca del parque")).toBe("invalido");
  });

  it("valida la ficha: obligatorios, teléfonos, correo y WhatsApp", () => {
    const base = { name: "Tienda Centro", municipalityId: 13, address: "Calle 33 No. 4008" };
    expect(TiendaBody.safeParse(base).success).toBe(true);
    expect(TiendaBody.safeParse({ ...base, name: "ab" }).success).toBe(false);
    expect(TiendaBody.safeParse({ ...base, address: "" }).success).toBe(false);
    expect(TiendaBody.safeParse({ ...base, municipalityId: 0 }).success).toBe(false);
    expect(TiendaBody.safeParse({ ...base, email: "no-es-correo" }).success).toBe(false);
    expect(TiendaBody.safeParse({ ...base, phone: "<script>" }).success).toBe(false);
    expect(TiendaBody.safeParse({ ...base, whatsapp: "12" }).success).toBe(false);
    const ok = TiendaBody.parse({ ...base, email: "", phone: "  ", reference: "" });
    expect(ok.email).toBeNull(); expect(ok.phone).toBeNull(); expect(ok.reference).toBeNull();
  });
});
