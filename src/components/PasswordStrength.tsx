"use client";
import Icon from "@/components/brand/Icon";
import { MIN_CLAVE, revisarContrasena, type DatosCuenta, type ReglaClave } from "@/lib/password-policy";
import { usePreferences } from "@/components/site/Preferences";

const REGLAS: { id: ReglaClave; clave: string }[] = [
  { id: "longitud", clave: "pw.rule.length" },
  { id: "noComun", clave: "pw.rule.common" },
];

/**
 * Las dos reglas de la contraseña nueva, en una línea corta debajo del campo
 * y marcadas en vivo. Solo al crear o cambiar la contraseña, nunca al entrar.
 */
export default function PasswordStrength({ valor, datos, id }: { valor: string; datos?: DatosCuenta; id?: string }) {
  const { t } = usePreferences();
  const { reglas } = revisarContrasena(valor, datos);
  const escrito = valor.length > 0;
  return (
    <ul id={id} className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-live="polite">
      {REGLAS.map(({ id: regla, clave }) => {
        const ok = escrito && reglas[regla];
        return (
          <li key={regla} className={`flex items-center gap-1 ${ok ? "text-emerald-700" : escrito ? "text-red-600" : "text-slate-500"}`}>
            <Icon name={ok ? "check" : escrito ? "close" : "info"} size={12} />
            <span>
              {t(clave).replace("{min}", String(MIN_CLAVE))}
              <span className="sr-only"> — {ok ? t("pw.ok") : t("pw.pending")}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
