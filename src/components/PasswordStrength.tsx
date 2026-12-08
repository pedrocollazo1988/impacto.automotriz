"use client";
import { medirFuerza } from "@/lib/password-policy";
import { usePreferences } from "@/components/site/Preferences";

const ETIQUETA = { debil: "auth2.pwWeak", media: "auth2.pwMedium", fuerte: "auth2.pwStrong" } as const;
const PISTA = { debil: "auth2.pwHintWeak", media: "auth2.pwHintMedium", fuerte: "auth2.pwHintStrong" } as const;
const BARRA = { debil: "bg-red-500", media: "bg-amber-500", fuerte: "bg-emerald-500" } as const;
const TEXTO = { debil: "text-red-600", media: "text-amber-600", fuerte: "text-emerald-700" } as const;
const SEGMENTOS = { debil: 1, media: 2, fuerte: 3 } as const;

/** Barra de tres tramos con la fuerza de la contraseña que se está escribiendo. */
export default function PasswordStrength({ valor }: { valor: string }) {
  const { t } = usePreferences();
  const { nivel } = medirFuerza(valor);
  if (nivel === "vacia") return null;
  const etiqueta = t(ETIQUETA[nivel]);
  return (
    <div className="mt-2">
      <div className="flex gap-1" role="img" aria-label={`${t("auth2.pwLabel")}: ${etiqueta}`}>
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= SEGMENTOS[nivel] ? BARRA[nivel] : "bg-slate-200"}`} />
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-600" aria-live="polite">
        <span className={`font-semibold ${TEXTO[nivel]}`}>{etiqueta}</span> · {t(PISTA[nivel])}
      </p>
    </div>
  );
}
