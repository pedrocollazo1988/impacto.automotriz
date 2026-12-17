"use client";
import { TURNSTILE_SITE_KEY } from "@/lib/turnstile-clave";
import { useState } from "react";
import Icon from "@/components/brand/Icon";
import Turnstile from "@/components/Turnstile";
import { usePreferences } from "@/components/site/Preferences";

export default function VerifyBanner() {
  const { t } = usePreferences();
  const [pin, setPin] = useState("");
  const [token, setToken] = useState("");
  const [captchaKey, setCaptchaKey] = useState(0);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const verificar = async () => {
    setError(""); setMsg("");
    if (!/^\d{6}$/.test(pin)) return setError(t("verify.errLen"));
    if (TURNSTILE_SITE_KEY && !token) return setError(t("verify.errCaptcha"));
    setBusy(true);
    const r = await fetch("/api/account/verify-pin", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin, turnstileToken: token }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) { setMsg(t("verify.ok")); setTimeout(() => location.reload(), 700); return; }
    setPin(""); setToken(""); setCaptchaKey((k) => k + 1);
    setError(j.error ?? t("verify.errCode"));
  };

  const reenviar = async () => {
    setError(""); setMsg("");
    const r = await fetch("/api/account/verify-resend", { method: "POST" });
    setMsg(r.ok ? t("verify.resent") : t("verify.wait"));
  };

  return (
    <div className="card border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <div className="flex items-start gap-3">
        <Icon name="mail" size={18} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("verify.title")}</p>
          <p className="mt-0.5 text-xs text-amber-800">{t("verify.body")}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              aria-label={t("verify.codeAria")}
              placeholder="000000"
              className="h-10 w-32 rounded-lg border border-amber-300 bg-white px-3 text-center font-mono text-lg tracking-[0.35em] text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
            />
            <button type="button" disabled={busy} onClick={verificar} className="btn btn-primary h-10 disabled:opacity-50">
              {busy ? t("verify.checking") : t("verify.confirm")}
            </button>
            <button type="button" onClick={reenviar} className="btn btn-ghost h-10 border-amber-300 px-3 text-xs text-amber-800">{t("verify.resend")}</button>
          </div>
          <Turnstile key={captchaKey} onToken={setToken} className="mt-2" />
          {error && <p role="alert" className="mt-2 text-xs font-medium text-red-700">{error}</p>}
          {msg && <p role="status" className="mt-2 text-xs font-medium text-emerald-800">{msg}</p>}
        </div>
      </div>
    </div>
  );
}
