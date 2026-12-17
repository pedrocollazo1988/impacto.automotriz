"use client";
import { TURNSTILE_SITE_KEY } from "@/lib/turnstile-clave";
import { useState } from "react";
import PasswordField from "@/components/PasswordField";
import Turnstile from "@/components/Turnstile";
import Ventana from "@/components/site/Ventana";
import { usePreferences } from "@/components/site/Preferences";
import { esContrasenaValida } from "@/lib/password-policy";

/** Nueva contraseña desde el enlace del correo, en ventana. Al guardar, pasa al acceso. */
export default function ResetModal({ token, onClose, onHecho }: { token: string | null; onClose: () => void; onHecho: () => void }) {
  const { t } = usePreferences();
  const [p, setP] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState(""); const [captchaKey, setCaptchaKey] = useState(0);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!esContrasenaValida(p)) return setErr(t("reset.errWeak"));
    if (TURNSTILE_SITE_KEY && !captcha) return setErr(t("reset.errCaptcha"));
    setBusy(true);
    const r = await fetch("/api/account/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password: p, turnstileToken: captcha }) }).catch(() => null);
    setBusy(false);
    setCaptcha(""); setCaptchaKey((k) => k + 1);
    if (r?.ok) { setP(""); return onHecho(); }
    const codigo = r ? (await r.json().catch(() => ({}))).error : undefined;
    setErr(codigo === "AUTH_PASSWORD_WEAK" ? t("reset.errWeak") : codigo ?? t("reset.errGeneral"));
  };
  return (
    <Ventana open={!!token} onClose={onClose} label={t("reset.title")}>
      <form onSubmit={guardar} className="card space-y-4 p-6">
        <h2 className="font-display text-xl font-bold text-navy">{t("reset.title")}</h2>
        <div>
          <PasswordField medidor placeholder={t("reset.passwordPlaceholder")} autoComplete="new-password" value={p} onChange={(e) => setP(e.target.value)} />
          {err && <p role="alert" className="mt-1.5 text-xs text-red-600">{err}</p>}
        </div>
        <Turnstile key={captchaKey} onToken={setCaptcha} />
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? t("reset.saving") : t("reset.save")}</button>
      </form>
    </Ventana>
  );
}
