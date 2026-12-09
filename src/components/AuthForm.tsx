"use client";
import { useEffect, useState } from "react";
import Icon from "@/components/brand/Icon";
import PasswordField from "@/components/PasswordField";
import Turnstile from "@/components/Turnstile";
import Captcha, { type CaptchaValue } from "@/components/site/Captcha";
import CodigoOtp from "@/components/CodigoOtp";
import PhoneField from "@/components/phone/PhoneField";
import { usePreferences } from "@/components/site/Preferences";
import { esContrasenaValida } from "@/lib/password-policy";

type Canal = "email" | "phone";
type Modo = "login" | "register" | "forgot" | "codigo";
type Proposito = "register" | "login" | "reset";

export default function AuthForm({ google = false, next, aviso }: { google?: boolean; next?: string; aviso?: string }) {
  const { t } = usePreferences();
  const destino = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  const [modo, setModo] = useState<Modo>("login");
  const [canal, setCanal] = useState<Canal>("email");
  const [conClave, setConClave] = useState(false); // teléfono + contraseña en lugar de código
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" });
  const [marketing, setMarketing] = useState(false);
  const [acepto, setAcepto] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot
  const [turnstileToken, setTurnstileToken] = useState("");
  const [captcha, setCaptcha] = useState<CaptchaValue>({ token: "", answer: "", ok: false });
  const [captchaKey, setCaptchaKey] = useState(0);
  const usaTurnstile = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const [msg, setMsg] = useState("");
  const [msgOk, setMsgOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [intento, setIntento] = useState(false);

  const [codigo, setCodigo] = useState("");
  const [otp, setOtp] = useState<{ telefono: string; proposito: Proposito } | null>(null);
  const [espera, setEspera] = useState(0);
  // El teléfono solo se ofrece si hay un proveedor de SMS real: en modo prueba
  // el código no llega y el cliente se quedaría fuera sin saber por qué.
  const [telefonoListo, setTelefonoListo] = useState<boolean | null>(null); // null = aún no se sabe
  const [smsProveedor, setSmsProveedor] = useState("");
  const [viaCorreo, setViaCorreo] = useState(false); // sin SMS, el código llega al correo
  const [destinoOtp, setDestinoOtp] = useState<{ tipo: "phone" | "email"; valor: string } | null>(null);
  // La prop llega del servidor; si la vista es cliente (checkout) se sabe al consultar el canal.
  const [googleListo, setGoogleListo] = useState(google);
  useEffect(() => {
    let vivo = true;
    fetch("/api/account/phone/otp")
      .then((r) => r.json())
      .then((j) => { if (vivo) { setTelefonoListo(j?.disponible === true); setSmsProveedor(typeof j?.proveedor === "string" ? j.proveedor : ""); setViaCorreo(j?.canal === "email"); if (j?.google === true) setGoogleListo(true); } })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);
  const whatsapp = smsProveedor === "whatsapp";
  const puedeTelefono = telefonoListo === true;
  useEffect(() => { if (!puedeTelefono && canal === "phone") setCanal("email"); }, [puedeTelefono, canal]);

  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  // Para enviar basta con que el código esté escrito entero: el servidor lo
  // comprueba de nuevo. Exigir el visto bueno en vivo fallaba si se pulsaba
  // "Crear cuenta" mientras aún se comprobaba o si esa comprobación no llegaba.
  const captchaEscrito = captcha.ok || (!!captcha.token && captcha.answer.length === 4);

  useEffect(() => {
    if (espera <= 0) return;
    const id = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [espera]);

  /** Los errores del servidor llegan como código (AUTH_...); se traducen aquí. */
  const mensaje = (codigoError?: string) => {
    if (!codigoError) return t("err.default");
    const clave = `err.${codigoError}`;
    const traducido = t(clave);
    return traducido === clave ? codigoError : traducido;
  };

  const errores = {
    name: modo === "register" && f.name.trim().length < 2 ? t("auth.name") : "",
    email: canal === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim()) ? t("auth.email") : "",
    phone: canal === "phone" && f.phone.length > 0 && !/^\+[1-9]\d{5,15}$/.test(f.phone) ? t("err.AUTH_PHONE_INVALID") : "",
    // Al entrar no se juzga la contraseña (puede ser anterior a la política): basta con que exista.
    password: canal === "email" && modo !== "forgot" && (modo === "login" ? !f.password : !esContrasenaValida(f.password, f)) ? (modo === "login" ? t("auth.passwordLogin") : t("err.AUTH_PASSWORD_WEAK")) : "",
    emailTel: canal === "phone" && modo === "register" && viaCorreo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim()) ? t("auth.email") : "",
    passwordTel: canal === "phone" && conClave && !f.password ? t("auth.passwordLogin") : "",
    acepto: modo === "register" && !acepto ? t("auth.accept") : "",
  };

  const irACodigo = (telefono: string, proposito: Proposito, esperaSrv = 60, destino?: { tipo: "phone" | "email"; valor: string }) => {
    setOtp({ telefono, proposito });
    setDestinoOtp(destino ?? { tipo: "phone", valor: telefono });
    setCodigo("");
    setEspera(esperaSrv);
    setModo("codigo");
    setMsg("");
    setMsgOk(false);
  };

  const pedirOtp = async (proposito: Proposito) => {
    setBusy(true); setMsg("");
    const r = await fetch(modo === "register" ? "/api/account/phone/register" : "/api/account/phone/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        modo === "register"
          ? { name: f.name, phone: f.phone, ...(f.email.trim() ? { email: f.email.trim() } : {}), ...(f.password ? { password: f.password } : {}), marketing, acepto, website, turnstileToken, captchaToken: captcha.token, captchaAnswer: captcha.answer }
          : { phone: f.phone, purpose: proposito === "reset" ? "reset" : "login", turnstileToken },
      ),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    setTurnstileToken("");
    setCaptchaKey((k) => k + 1);
    if (!r.ok) { setMsgOk(false); setMsg(mensaje(j.error)); return; }
    const porCorreo = j.via === "email";
    irACodigo(f.phone, proposito, typeof j.retryAfter === "number" ? j.retryAfter : 60, {
      tipo: porCorreo ? "email" : "phone",
      valor: porCorreo ? (typeof j.enviadoA === "string" ? j.enviadoA : f.email.trim()) : f.phone,
    });
    if (j.debugCode) { setMsgOk(true); setMsg(t("auth2.debugCode").replace("{code}", j.debugCode)); } // solo con SMS_MOCK_ECHO en desarrollo
  };

  const verificar = async (valor: string) => {
    if (!otp || valor.length !== 6 || busy) return;
    setBusy(true); setMsg("");
    const r = await fetch(otp.proposito === "reset" ? "/api/account/phone/reset" : "/api/account/phone/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(otp.proposito === "reset" ? { phone: otp.telefono, code: valor, password: f.password } : { phone: otp.telefono, code: valor }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setCodigo(""); setMsgOk(false); setMsg(mensaje(j.error)); return; }
    if (otp.proposito === "reset") {
      // Pedro (dic 2026): tras cambiar la contraseña se vuelve a entrar con ella.
      await fetch("/api/account/session", { method: "DELETE" }).catch(() => {});
      setOtp(null); setModo("login"); setCanal("phone"); setConClave(true);
      setF((v) => ({ ...v, password: "" })); setCodigo(""); setIntento(false);
      setMsgOk(true); setMsg(t("auth.passwordChangedLogin"));
      return;
    }
    if (otp.proposito === "register") {
      setMsgOk(true);
      setMsg(t("auth.createdPhone"));
      setTimeout(() => { location.href = destino ?? j.redirect ?? "/cuenta"; }, 1800);
      return;
    }
    location.href = destino ?? j.redirect ?? "/cuenta";
  };

  const entrarConClave = async () => {
    setIntento(true);
    if (errores.passwordTel) { setMsgOk(false); return setMsg(errores.passwordTel); }
    setBusy(true); setMsg("");
    const r = await fetch("/api/account/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: f.phone, password: f.password, turnstileToken }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsgOk(false); return setMsg(mensaje(j.error)); }
    location.href = destino ?? "/cuenta";
  };

  const irConCorreo = async () => {
    if (errores.email || errores.password || errores.acepto || errores.name) { setMsgOk(false); return setMsg(t("auth.review")); }
    if (modo === "register") {
      if (usaTurnstile && !turnstileToken) { setMsgOk(false); return setMsg(t("auth.captcha")); }
      if (!usaTurnstile && !captchaEscrito) { setMsgOk(false); return setMsg(t("auth.captcha")); }
    }
    setBusy(true); setMsg(""); setMsgOk(false);
    const url = modo === "login" ? "/api/account/session" : modo === "register" ? "/api/account/register" : "/api/account/forgot";
    const payload = modo === "register"
      ? { ...f, marketing, acepto, website, turnstileToken, captchaToken: captcha.token, captchaAnswer: captcha.answer }
      : { email: f.email, password: f.password, turnstileToken };
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setTurnstileToken(""); setCaptchaKey((k) => k + 1); return setMsg(mensaje(j.error)); }
    if (modo === "forgot") { setMsgOk(true); return setMsg(t("auth.resetSent")); }
    if (modo === "register" && j.emailSent === false) {
      setMsgOk(false);
      setMsg(j.emailError ?? mensaje());
      setTimeout(() => { location.href = destino ?? "/cuenta"; }, 2500);
      return;
    }
    if (modo === "register") {
      // Mensaje en verde antes de salir: la cuenta ya existe y el código va al correo.
      setMsgOk(true);
      setMsg(t("auth.created"));
      setTimeout(() => { location.href = destino ?? "/cuenta"; }, 2200);
      return;
    }
    location.href = destino ?? location.pathname + location.search;
  };

  const go = async () => {
    setIntento(true);
    if (canal === "email") return irConCorreo();
    if (modo === "register") {
      if (errores.name || errores.phone || errores.emailTel || errores.acepto) { setMsgOk(false); return setMsg(t("auth.review")); }
      if (usaTurnstile && !turnstileToken) { setMsgOk(false); return setMsg(t("auth.captcha")); }
      if (!usaTurnstile && !captchaEscrito) { setMsgOk(false); return setMsg(t("auth.captcha")); }
      return pedirOtp("register");
    }
    if (modo === "forgot") return pedirOtp("reset");
    if (conClave) return entrarConClave();
    if (errores.phone) { setMsgOk(false); return setMsg(errores.phone); }
    return pedirOtp("login");
  };

  const reiniciar = (m: Modo) => {
    setModo(m); setMsg(""); setMsgOk(false); setIntento(false); setTurnstileToken("");
    setCaptcha({ token: "", answer: "", ok: false }); setCaptchaKey((k) => k + 1); setCodigo("");
  };

  const titulos = { login: t("auth.login"), register: t("auth.register"), forgot: t("auth.forgot"), codigo: t("otp.title") } as const;
  const etiquetaBoton =
    modo === "login" ? (canal === "phone" && !conClave ? (viaCorreo ? t("auth.sendCodeEmail") : t("auth.sendCodeSms")) : t("auth.enter"))
    : modo === "register" ? t("auth.create")
    : canal === "phone" && viaCorreo ? t("auth.sendCodeEmail") : t("auth.sendCode");

  return (
    <div className="card p-6">
      {modo !== "codigo" && (
        <div className="mb-5 flex gap-1 rounded-xl bg-slate-100 p-1" role="tablist" aria-label={t("auth.login")}>
          {(["login", "register"] as const).map((m) => (
            <button key={m} role="tab" aria-selected={modo === m} onClick={() => reiniciar(m)} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${modo === m ? "bg-white text-navy shadow-sm" : "text-slate-600 hover:text-navy"}`}>
              {m === "login" ? t("auth.enter") : t("auth.create")}
            </button>
          ))}
        </div>
      )}

      <h2 className="font-display text-xl font-bold text-navy">{titulos[modo]}</h2>
      {aviso && !msg && modo === "login" && <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{aviso}</p>}

      {(modo === "login" || modo === "register") && puedeTelefono && (
        <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("auth.byPhone")}>
          {(["email", "phone"] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={canal === c}
              onClick={() => { setCanal(c); setMsg(""); setMsgOk(false); setIntento(false); }}
              className={`flex min-h-10 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition ${
                canal === c ? "border-[color:var(--color-action)] bg-[color:var(--color-action)]/5 text-[color:var(--color-action-deep)]" : "border-slate-200 text-slate-600 hover:border-slate-300"
              }`}
            >
              <Icon name={c === "email" ? "mail" : "mobile"} size={15} /> {c === "email" ? t("auth.byEmail") : whatsapp ? "WhatsApp" : t("auth.byPhone")}
            </button>
          ))}
        </div>
      )}

      {modo === "codigo" && otp ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-slate-600">
            {destinoOtp?.tipo === "email"
              ? t("otp.sentToEmail").replace("{email}", destinoOtp.valor)
              : t("otp.sentTo").replace("{phone}", otp.telefono)}
          </p>
          <CodigoOtp
            value={codigo}
            onChange={setCodigo}
            onComplete={(v) => { if (otp.proposito !== "reset") verificar(v); }}
            error={!msgOk && msg ? msg : ""}
            disabled={busy}
          />
          {otp.proposito === "reset" && (
            <PasswordField medidor datos={f} placeholder={t("otp.newPassword")} autoComplete="new-password" value={f.password} onChange={(e) => set("password", e.target.value)} />
          )}
          <button disabled={busy || codigo.length !== 6} onClick={() => verificar(codigo)} className="btn btn-primary w-full disabled:opacity-50">
            {busy ? `${t("otp.verify")}…` : otp.proposito === "reset" ? t("otp.reset") : t("otp.verify")}
          </button>
          <p className="text-center text-xs text-slate-500">{t("otp.hint")}</p>
          <div className="flex items-center justify-between gap-2 text-sm">
            <button type="button" onClick={() => reiniciar(otp.proposito === "reset" ? "forgot" : otp.proposito === "register" ? "register" : "login")} className="text-slate-500 hover:text-navy">
              {otp.proposito === "register" ? t("otp.changePhone") : t("auth.backLogin")}
            </button>
            <button type="button" disabled={espera > 0 || busy} onClick={() => pedirOtp(otp.proposito)} className="font-semibold text-[color:var(--color-action-deep)] disabled:text-slate-400">
              {espera > 0 ? t("otp.resendIn").replace("{s}", String(espera)) : t("otp.resend")}
            </button>
          </div>
          {msg && <p role="status" className={`rounded-lg p-3 text-sm ${msgOk ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg}</p>}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {/* El nombre se pide en los dos canales: el servidor lo exige para crear
              la cuenta (sin él respondía «Datos inválidos»). */}
          {modo === "register" && (
            <label className="block">
              <input className={`input ${intento && errores.name ? "border-red-400 ring-2 ring-red-100" : ""}`} placeholder={t("auth.name")} autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} aria-invalid={intento && !!errores.name} />
            </label>
          )}

          {canal === "phone" && modo === "register" && viaCorreo && (
            <label className="block">
              <input className={`input ${intento && errores.emailTel ? "border-red-400 ring-2 ring-red-100" : ""}`} type="email" placeholder={t("auth.email")} autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} aria-invalid={intento && !!errores.emailTel} />
              {intento && errores.emailTel && <span className="mt-1 block text-xs text-red-600">{errores.emailTel}</span>}
            </label>
          )}

          {canal === "email" ? (
            <label className="block">
              <input className={`input ${intento && errores.email ? "border-red-400 ring-2 ring-red-100" : ""}`} type="email" placeholder={t("auth.email")} autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} aria-invalid={intento && !!errores.email} />
            </label>
          ) : (
            <>
              <PhoneField value={f.phone} onChange={(v) => set("phone", v)} error={intento && errores.phone ? errores.phone : ""} autoFocus />
              {modo !== "forgot" && (
                <p className="text-xs text-slate-500">
                  {viaCorreo
                    ? modo === "register" ? t("auth.phoneEmailRegisterHint") : t("auth.phoneEmailHint")
                    : whatsapp ? t("auth.byWhatsappHint") : t("auth.byPhoneHint")}
                </p>
              )}
            </>
          )}

          {canal === "email" && modo !== "forgot" && (
            <div>
              <PasswordField medidor={modo === "register"} datos={f} placeholder={modo === "login" ? t("auth.passwordLogin") : t("auth.password")} autoComplete={modo === "login" ? "current-password" : "new-password"} value={f.password} onChange={(e) => set("password", e.target.value)} />
              {intento && errores.password && <span className="mt-1 block text-xs text-red-600">{errores.password}</span>}
            </div>
          )}

          {canal === "phone" && modo === "login" && conClave && (
            <div>
              <PasswordField placeholder={t("auth.passwordLogin")} autoComplete="current-password" value={f.password} onChange={(e) => set("password", e.target.value)} />
              {intento && errores.passwordTel && <span className="mt-1 block text-xs text-red-600">{errores.passwordTel}</span>}
            </div>
          )}

          {canal === "phone" && modo === "register" && (
            <PasswordField medidor={f.password.length > 0} datos={f} placeholder={t("auth.passwordOptional")} autoComplete="new-password" value={f.password} onChange={(e) => set("password", e.target.value)} />
          )}

          {modo === "register" && (
            <>
              <label className="flex gap-2 text-xs text-slate-600"><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-0.5" />{t("auth.marketing")}</label>
              <label className={`flex gap-2 text-xs ${intento && errores.acepto ? "text-red-600" : "text-slate-600"}`}>
                <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-0.5" aria-invalid={intento && !!errores.acepto} />
                <span>{t("auth.accept")}</span>
              </label>
            </>
          )}

          {/* Campo trampa: una persona no lo ve ni lo rellena. */}
          <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
            <label>{t("auth2.honeypot")}<input tabIndex={-1} autoComplete="off" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
          </div>

          {modo === "register" && (usaTurnstile ? <Turnstile key={captchaKey} onToken={setTurnstileToken} /> : <Captcha key={captchaKey} onChange={setCaptcha} error={intento && !captchaEscrito ? t("auth.captcha") : ""} />)}
          {modo !== "register" && canal === "phone" && usaTurnstile && <Turnstile key={captchaKey} onToken={setTurnstileToken} />}

          <button disabled={busy} onClick={go} className="btn btn-primary w-full disabled:opacity-50">{busy ? "…" : etiquetaBoton}</button>

          {canal === "phone" && modo === "login" && (
            <button type="button" onClick={() => { setConClave((v) => !v); setMsg(""); }} className="w-full text-center text-xs font-semibold text-slate-500 hover:text-navy">
              {conClave ? t("auth.loginWithCode") : t("auth.loginWithPassword")}
            </button>
          )}

          {googleListo && modo !== "forgot" && (
            <a href={next ? `/api/account/google/start?next=${encodeURIComponent(next)}` : "/api/account/google/start"} className="btn btn-ghost w-full"><Icon name="user" size={16} /> {t("auth.google")}</a>
          )}

          {msg && <p role="status" className={`rounded-lg p-3 text-sm ${msgOk ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg}</p>}
        </div>
      )}

      {modo !== "codigo" && (
        <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
          {modo !== "forgot" && <button onClick={() => reiniciar("forgot")} className="text-slate-500 hover:text-navy">{t("auth.forgotLink")}</button>}
          {modo === "forgot" && <button onClick={() => reiniciar("login")} className="text-[color:var(--color-action-deep)] hover:underline">{t("auth.backLogin")}</button>}
        </div>
      )}
    </div>
  );
}
