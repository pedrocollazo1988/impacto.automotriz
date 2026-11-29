import http from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { cuerpoSms, elegirProveedor, estadoSms, faltantesSms, plantillaSms, proveedorSms } from "@/lib/sms";
import { TwilioSms } from "@/lib/sms/twilio";
import { VonageSms } from "@/lib/sms/vonage";
import { InfobipSms, urlInfobip } from "@/lib/sms/infobip";
import { WhatsappSms } from "@/lib/sms/whatsapp";

type Captura = { metodo: string; ruta: string; headers: http.IncomingHttpHeaders; cuerpo: string };

const capturas: Captura[] = [];
let respuesta: { status: number; body: string } = { status: 200, body: "{}" };
let servidor: http.Server;
let base = "";

// Los adaptadores hablan HTTP de verdad: se apuntan a un servidor local y se
// comprueba la petición que sale, sin tocar los proveedores reales.
beforeAll(async () => {
  servidor = http.createServer((req, res) => {
    let cuerpo = "";
    req.on("data", (trozo) => (cuerpo += trozo));
    req.on("end", () => {
      capturas.push({ metodo: req.method ?? "", ruta: req.url ?? "", headers: req.headers, cuerpo });
      res.writeHead(respuesta.status, { "Content-Type": "application/json" });
      res.end(respuesta.body);
    });
  });
  await new Promise<void>((listo) => servidor.listen(0, "127.0.0.1", listo));
  const dir = servidor.address() as { port: number };
  base = `http://127.0.0.1:${dir.port}`;
});

const CLAVES = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM", "TWILIO_MESSAGING_SERVICE_SID", "TWILIO_API_BASE", "VONAGE_API_KEY", "VONAGE_API_SECRET", "VONAGE_FROM", "VONAGE_API_BASE", "INFOBIP_API_KEY", "INFOBIP_BASE_URL", "INFOBIP_FROM", "SMS_FROM", "SMS_PROVIDER",
  "WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID", "WHATSAPP_TEMPLATE", "WHATSAPP_TEMPLATE_LANG", "WHATSAPP_TEMPLATE_PRUEBA", "WHATSAPP_API_BASE", "WHATSAPP_API_VERSION"];
const entornoPrevio = new Map(CLAVES.map((k) => [k, process.env[k]]));

afterAll(async () => {
  await new Promise<void>((listo) => servidor.close(() => listo()));
  for (const [k, v] of entornoPrevio) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

beforeEach(() => {
  capturas.length = 0;
  respuesta = { status: 200, body: "{}" };
  for (const k of CLAVES) delete process.env[k];
});

const codigo = "123456";

describe("Twilio", () => {
  it("manda To, From y el texto por formulario con autenticación básica", async () => {
    Object.assign(process.env, { TWILIO_ACCOUNT_SID: "AC123", TWILIO_AUTH_TOKEN: "secreto", TWILIO_FROM: "+15550001111", TWILIO_API_BASE: base });
    const r = await new TwilioSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es" });

    expect(r).toEqual({ ok: true });
    expect(capturas).toHaveLength(1);
    const [p] = capturas;
    expect(p.metodo).toBe("POST");
    expect(p.ruta).toBe("/2010-04-01/Accounts/AC123/Messages.json");
    expect(p.headers.authorization).toBe(`Basic ${Buffer.from("AC123:secreto").toString("base64")}`);
    expect(p.headers["content-type"]).toContain("application/x-www-form-urlencoded");
    const form = new URLSearchParams(p.cuerpo);
    expect(form.get("To")).toBe("+5355551234");
    expect(form.get("From")).toBe("+15550001111");
    expect(form.get("Body")).toContain(codigo);
    expect(form.get("MessagingServiceSid")).toBeNull();
  });

  it("usa el servicio de mensajería cuando no hay número remitente", async () => {
    Object.assign(process.env, { TWILIO_ACCOUNT_SID: "AC123", TWILIO_AUTH_TOKEN: "secreto", TWILIO_MESSAGING_SERVICE_SID: "MG999", TWILIO_API_BASE: base });
    const r = await new TwilioSms().enviarCodigo({ to: "+5355551234", codigo, lang: "en" });

    expect(r.ok).toBe(true);
    const form = new URLSearchParams(capturas[0].cuerpo);
    expect(form.get("MessagingServiceSid")).toBe("MG999");
    expect(form.get("From")).toBeNull();
    expect(form.get("Body")).toContain("verification code");
  });

  it("devuelve el estado HTTP cuando el proveedor falla", async () => {
    Object.assign(process.env, { TWILIO_ACCOUNT_SID: "AC123", TWILIO_AUTH_TOKEN: "secreto", TWILIO_FROM: "+1", TWILIO_API_BASE: base });
    respuesta = { status: 500, body: "{}" };
    expect(await new TwilioSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es" })).toEqual({ ok: false, error: "twilio_500" });
  });

  it("envía el texto propio cuando se indica (mensaje de prueba del panel)", async () => {
    Object.assign(process.env, { TWILIO_ACCOUNT_SID: "AC123", TWILIO_AUTH_TOKEN: "secreto", TWILIO_FROM: "+1", TWILIO_API_BASE: base });
    await new TwilioSms().enviarCodigo({ to: "+5355551234", codigo: "", lang: "es", texto: "Prueba de configuración" });
    expect(new URLSearchParams(capturas[0].cuerpo).get("Body")).toBe("Prueba de configuración");
  });

  it("no llama a la red sin credenciales", async () => {
    expect(await new TwilioSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es" })).toEqual({ ok: false, error: "twilio_sin_configurar" });
    expect(capturas).toHaveLength(0);
  });
});

describe("Vonage", () => {
  it("manda el destino sin el + y acepta el estado 0", async () => {
    Object.assign(process.env, { VONAGE_API_KEY: "k1", VONAGE_API_SECRET: "s1", VONAGE_FROM: "Impacto", VONAGE_API_BASE: base });
    respuesta = { status: 200, body: JSON.stringify({ messages: [{ status: "0" }] }) };
    const r = await new VonageSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es" });

    expect(r).toEqual({ ok: true });
    const [p] = capturas;
    expect(p.ruta).toBe("/sms/json");
    const form = new URLSearchParams(p.cuerpo);
    expect(form.get("api_key")).toBe("k1");
    expect(form.get("api_secret")).toBe("s1");
    expect(form.get("from")).toBe("Impacto");
    expect(form.get("to")).toBe("5355551234");
    expect(form.get("text")).toContain(codigo);
    expect(form.get("type")).toBe("unicode");
  });

  it("trata como error un estado distinto de 0 aunque el HTTP sea 200", async () => {
    Object.assign(process.env, { VONAGE_API_KEY: "k1", VONAGE_API_SECRET: "s1", VONAGE_API_BASE: base });
    respuesta = { status: 200, body: JSON.stringify({ messages: [{ status: "15" }] }) };
    expect(await new VonageSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es" })).toEqual({ ok: false, error: "vonage_15" });
  });

  it("no llama a la red sin credenciales", async () => {
    expect(await new VonageSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es" })).toEqual({ ok: false, error: "vonage_sin_configurar" });
    expect(capturas).toHaveLength(0);
  });
});

describe("Infobip", () => {
  it("manda JSON con destino, remitente y texto", async () => {
    Object.assign(process.env, { INFOBIP_API_KEY: "app-key", INFOBIP_BASE_URL: base, INFOBIP_FROM: "Impacto" });
    const r = await new InfobipSms().enviarCodigo({ to: "+5355551234", codigo, lang: "en" });

    expect(r).toEqual({ ok: true });
    const [p] = capturas;
    expect(p.ruta).toBe("/sms/2/text/advanced");
    expect(p.headers.authorization).toBe("App app-key");
    expect(p.headers["content-type"]).toContain("application/json");
    const json = JSON.parse(p.cuerpo);
    expect(json.messages[0].destinations[0].to).toBe("+5355551234");
    expect(json.messages[0].from).toBe("Impacto");
    expect(json.messages[0].text).toContain(codigo);
  });

  it("acepta el subdominio sin esquema y la URL completa", () => {
    expect(urlInfobip("xxxxx.api.infobip.com")).toBe("https://xxxxx.api.infobip.com");
    expect(urlInfobip("https://xxxxx.api.infobip.com/")).toBe("https://xxxxx.api.infobip.com");
    expect(urlInfobip("http://127.0.0.1:9000")).toBe("http://127.0.0.1:9000");
  });

  it("exige remitente además de la clave y la base", async () => {
    Object.assign(process.env, { INFOBIP_API_KEY: "app-key", INFOBIP_BASE_URL: base });
    expect(await new InfobipSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es" })).toEqual({ ok: false, error: "infobip_sin_configurar" });
    expect(capturas).toHaveLength(0);
  });
});

describe("WhatsApp Cloud API", () => {
  const config = (extra: Record<string, string> = {}) =>
    Object.assign(process.env, { WHATSAPP_TOKEN: "EAAtoken", WHATSAPP_PHONE_ID: "1234567890", WHATSAPP_API_BASE: base, ...extra });

  it("manda la plantilla con el código como parámetro y el teléfono sin +", async () => {
    config({ WHATSAPP_TEMPLATE: "codigo_acceso", WHATSAPP_TEMPLATE_LANG: "es" });
    const r = await new WhatsappSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es" });

    expect(r).toEqual({ ok: true });
    expect(capturas).toHaveLength(1);
    const [p] = capturas;
    expect(p.metodo).toBe("POST");
    expect(p.ruta).toBe("/v21.0/1234567890/messages");
    expect(p.headers.authorization).toBe("Bearer EAAtoken");
    const cuerpo = JSON.parse(p.cuerpo);
    expect(cuerpo.messaging_product).toBe("whatsapp");
    expect(cuerpo.to).toBe("5355551234");
    expect(cuerpo.type).toBe("template");
    expect(cuerpo.template.name).toBe("codigo_acceso");
    expect(cuerpo.template.language.code).toBe("es");
    expect(cuerpo.template.components[0].parameters[0]).toEqual({ type: "text", text: codigo });
  });

  it("respeta la plantilla y el idioma configurados", async () => {
    config({ WHATSAPP_TEMPLATE: "codigo_v2", WHATSAPP_TEMPLATE_LANG: "en_US" });
    await new WhatsappSms().enviarCodigo({ to: "+5355551234", codigo, lang: "en" });

    const cuerpo = JSON.parse(capturas[0].cuerpo);
    expect(cuerpo.template.name).toBe("codigo_v2");
    expect(cuerpo.template.language.code).toBe("en_US");
  });

  it("no llama a la API si faltan credenciales", async () => {
    Object.assign(process.env, { WHATSAPP_TOKEN: "EAAtoken" });
    const r = await new WhatsappSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es" });

    expect(r).toEqual({ ok: false, error: "whatsapp_sin_configurar" });
    expect(capturas).toHaveLength(0);
  });

  it("informa del código de error del proveedor", async () => {
    config();
    respuesta = { status: 400, body: '{"error":{"message":"bad template"}}' };
    const r = await new WhatsappSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es" });

    expect(r).toEqual({ ok: false, error: "whatsapp_400" });
  });

  it("la prueba del panel usa su plantilla si está definida", async () => {
    config({ WHATSAPP_TEMPLATE_PRUEBA: "prueba_config" });
    await new WhatsappSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es", texto: "prueba" });

    const cuerpo = JSON.parse(capturas[0].cuerpo);
    expect(cuerpo.template.name).toBe("prueba_config");
    expect(cuerpo.template.components).toBeUndefined();
  });

  it("sin plantilla de prueba manda la de códigos con 000000", async () => {
    config();
    await new WhatsappSms().enviarCodigo({ to: "+5355551234", codigo, lang: "es", texto: "prueba" });

    const cuerpo = JSON.parse(capturas[0].cuerpo);
    expect(cuerpo.template.components[0].parameters[0].text).toBe("000000");
  });

  it("se elige solo cuando es el único proveedor completo", () => {
    Object.assign(process.env, { WHATSAPP_TOKEN: "EAAtoken", WHATSAPP_PHONE_ID: "1234567890" });
    expect(estadoSms()).toEqual({ proveedor: "whatsapp", real: true, listo: true, faltan: [] });
  });

  it("SMS_PROVIDER=whatsapp lo fuerza aunque haya Twilio completo", () => {
    Object.assign(process.env, {
      TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "t", TWILIO_FROM: "+1555",
      WHATSAPP_TOKEN: "EAAtoken", WHATSAPP_PHONE_ID: "1234567890", SMS_PROVIDER: "whatsapp",
    });
    expect(proveedorSms().nombre).toBe("whatsapp");
  });

  it("indica qué variables faltan", () => {
    expect(faltantesSms("whatsapp", { WHATSAPP_TOKEN: "x" })).toEqual(["WHATSAPP_PHONE_ID"]);
    expect(faltantesSms("whatsapp", {})).toEqual(["WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID"]);
  });
});

describe("elección de proveedor", () => {
  it("sin credenciales usa el mock", () => {
    expect(proveedorSms().nombre).toBe("mock");
  });

  it("SMS_PROVIDER manda sobre las credenciales presentes", () => {
    Object.assign(process.env, { SMS_PROVIDER: "vonage", TWILIO_ACCOUNT_SID: "AC", TWILIO_AUTH_TOKEN: "t" });
    expect(proveedorSms().nombre).toBe("vonage");
  });

  it("elige el primer proveedor con credenciales completas", () => {
    Object.assign(process.env, { VONAGE_API_KEY: "k", VONAGE_API_SECRET: "s" });
    expect(proveedorSms().nombre).toBe("vonage");
    Object.assign(process.env, { TWILIO_ACCOUNT_SID: "AC", TWILIO_AUTH_TOKEN: "t", TWILIO_FROM: "+1" });
    expect(proveedorSms().nombre).toBe("twilio");
    Object.assign(process.env, { INFOBIP_API_KEY: "k", INFOBIP_BASE_URL: "b" });
    expect(proveedorSms().nombre).toBe("twilio");
  });

  it("un Twilio a medias no tapa un Vonage que sí puede enviar", () => {
    Object.assign(process.env, { VONAGE_API_KEY: "k", VONAGE_API_SECRET: "s", TWILIO_ACCOUNT_SID: "AC", TWILIO_AUTH_TOKEN: "t" });
    expect(proveedorSms().nombre).toBe("vonage");
  });

  it("con SMS_PROVIDER=infobip devuelve infobip", () => {
    process.env.SMS_PROVIDER = "infobip";
    expect(proveedorSms().nombre).toBe("infobip");
  });
});

describe("plantilla del mensaje", () => {
  it("incluye el código y no lleva enlaces", () => {
    for (const lang of ["es", "en"] as const) {
      const texto = plantillaSms(lang, codigo);
      expect(texto).toContain(codigo);
      expect(texto).not.toMatch(/https?:\/\//);
      expect(texto.length).toBeLessThan(160);
    }
    expect(plantillaSms("es", codigo)).toMatch(/caduca en 5 minutos/i);
    expect(plantillaSms("en", codigo)).toMatch(/expires in 5 minutes/i);
  });
});

describe("diagnóstico del proveedor (panel)", () => {
  it("sin nada configurado avisa de que está en modo prueba", () => {
    expect(estadoSms({})).toEqual({ proveedor: "mock", real: false, listo: false, faltan: [] });
  });

  it("con SMS_PROVIDER forzado dice qué variables faltan", () => {
    expect(elegirProveedor({ SMS_PROVIDER: "twilio" })).toEqual({
      proveedor: "twilio",
      faltan: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM o TWILIO_MESSAGING_SERVICE_SID"],
    });
  });

  it("acepta el servicio de mensajería en lugar del número remitente", () => {
    const env = { SMS_PROVIDER: "twilio", TWILIO_ACCOUNT_SID: "AC", TWILIO_AUTH_TOKEN: "t", TWILIO_MESSAGING_SERVICE_SID: "MG" };
    expect(estadoSms(env)).toEqual({ proveedor: "twilio", real: true, listo: true, faltan: [] });
  });

  it("Vonage solo necesita clave y secreto", () => {
    expect(faltantesSms("vonage", { VONAGE_API_KEY: "k" })).toEqual(["VONAGE_API_SECRET"]);
    expect(estadoSms({ VONAGE_API_KEY: "k", VONAGE_API_SECRET: "s" })).toEqual({ proveedor: "vonage", real: true, listo: true, faltan: [] });
  });

  it("Infobip acepta SMS_FROM como remitente común", () => {
    const env = { SMS_PROVIDER: "infobip", INFOBIP_API_KEY: "k", INFOBIP_BASE_URL: "b", SMS_FROM: "Impacto" };
    expect(estadoSms(env).listo).toBe(true);
  });

  it("un SMS_PROVIDER desconocido no rompe: cae al mock", () => {
    expect(elegirProveedor({ SMS_PROVIDER: "desconocido" }).proveedor).toBe("mock");
  });
});

describe("cuerpo del mensaje", () => {
  it("usa el texto indicado o la plantilla del idioma", () => {
    expect(cuerpoSms({ to: "+1", codigo: "123456", lang: "es" })).toContain("123456");
    expect(cuerpoSms({ to: "+1", codigo: "123456", lang: "es", texto: "Hola" })).toBe("Hola");
  });
});
