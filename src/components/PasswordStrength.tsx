"use client";
import Icon from "@/components/brand/Icon";
import { MAX_CLAVE, MIN_CLAVE, medirFuerza, revisarContrasena, type DatosCuenta, type ReglaClave } from "@/lib/password-policy";
import { usePreferences } from "@/components/site/Preferences";

const ETIQUETA = { debil: "auth2.pwWeak", media: "auth2.pwMedium", fuerte: "auth2.pwStrong" } as const;
const BARRA = { debil: "bg-red-500", media: "bg-amber-500", fuerte: "bg-emerald-500" } as const;
const TEXTO = { debil: "text-red-600", media: "text-amber-600", fuerte: "text-emerald-700" } as const;
const SEGMENTOS = { debil: 1, media: 2, fuerte: 3 } as const;
const REGLAS: { id: ReglaClave; clave: string }[] = [
  { id: "longitud", clave: "pw.rule.length" },
  { id: "noComun", clave: "pw.rule.common" },
  { id: "noPersonal", clave: "pw.rule.personal" },
];

/**
 * Requisitos de la contraseña nueva, a la vista desde el principio y marcados
 * en vivo, más una barra de fuerza orientativa y el consejo de la frase.
 * Solo para crear o cambiar una contraseña: al iniciar sesión no se muestra.
 */
export default function PasswordStrength({ valor, datos, id }: { valor: string; datos?: DatosCuenta; id?: string }) {
  const { t } = usePreferences();
  const { reglas } = revisarContrasena(valor, datos);
  const { nivel } = medirFuerza(valor, datos);
  const escrito = valor.length > 0;
  return (
    <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs" id={id}>
      <p className="font-semibold text-navy">{t("pw.rulesTitle")}</p>
      <ul className="mt-1.5 space-y-1">
        {REGLAS.map(({ id, clave }) => {
          const ok = escrito && reglas[id];
          return (
            <li key={id} className={`flex items-start gap-1.5 ${ok ? "text-emerald-700" : escrito ? "text-red-600" : "text-slate-600"}`}>
              <span aria-hidden className="mt-px shrink-0"><Icon name={ok ? "check" : escrito ? "close" : "info"} size={13} /></span>
              <span>
                {t(clave).replace("{min}", String(MIN_CLAVE)).replace("{max}", String(MAX_CLAVE))}
                <span className="sr-only"> — {ok ? t("pw.ok") : t("pw.pending")}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-slate-500">{t("pw.tip")}</p>
      {nivel !== "vacia" && (
        <div className="mt-2">
          <div className="flex gap-1" role="img" aria-label={`${t("auth2.pwLabel")}: ${t(ETIQUETA[nivel])}`}>
            {[1, 2, 3].map((n) => (
              <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= SEGMENTOS[nivel] ? BARRA[nivel] : "bg-slate-200"}`} />
            ))}
          </div>
          <p className="mt-1 text-slate-600" aria-live="polite">
            {t("auth2.pwLabel")}: <span className={`font-semibold ${TEXTO[nivel]}`}>{t(ETIQUETA[nivel])}</span>
          </p>
        </div>
      )}
    </div>
  );
}
