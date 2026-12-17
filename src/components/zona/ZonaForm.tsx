"use client";
import { useEffect, useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";
import { useZona } from "./ZonaProvider";

type Opt = { id: number; name: string };

// Provincia → municipio → guardar. Enseña antes de guardar qué tienda atenderá
// esa zona, para que el cliente sepa qué va a ver. Lo usan el diálogo de la
// cabecera y la sugerencia de la portada.
export default function ZonaForm({ onDone, compacto = false }: { onDone?: () => void; compacto?: boolean }) {
  const { t } = usePreferences();
  const { zona, tiendas, fijar } = useZona();
  const router = useRouter();
  const id = useId();
  const [provs, setProvs] = useState<Opt[]>([]);
  const [muns, setMuns] = useState<Opt[]>([]);
  const [prov, setProv] = useState(zona ? String(zona.provinceId) : "");
  const [mun, setMun] = useState(zona ? String(zona.municipalityId) : "");
  const [estado, setEstado] = useState<"" | "cargando" | "guardando">("cargando");
  const [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    fetch("/api/geo").then((r) => (r.ok ? r.json() : [])).then((d: Opt[]) => { if (vivo) { setProvs(d); setEstado(""); } })
      .catch(() => { if (vivo) { setEstado(""); setError(t("zona.errLoad")); } });
    return () => { vivo = false; };
    // Solo al montar: `t` cambia con el idioma pero las provincias no.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setMuns([]);
    if (!prov) return;
    let vivo = true;
    fetch(`/api/geo?provinceId=${encodeURIComponent(prov)}`).then((r) => (r.ok ? r.json() : [])).then((d: Opt[]) => {
      if (!vivo) return;
      setMuns(d);
      setMun((m) => (d.some((x) => String(x.id) === m) ? m : ""));
    }).catch(() => { if (vivo) setError(t("zona.errLoad")); });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prov]);

  // Qué tienda atenderá la zona elegida (misma regla que el servidor).
  const vista = useMemo(() => {
    if (!mun || !prov) return null;
    const enMun = tiendas.filter((x) => String(x.municipalityId) === mun);
    if (enMun.length) return { tipo: "municipio" as const, lista: enMun };
    const enProv = tiendas.filter((x) => String(x.provinceId) === prov);
    if (enProv.length) return { tipo: "provincia" as const, lista: enProv };
    return { tipo: "ninguna" as const, lista: tiendas.filter((x) => x.isMain) };
  }, [mun, prov, tiendas]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prov) { setError(t("zona.errProvince")); return; }
    if (!mun) { setError(t("zona.errMunicipality")); return; }
    setError(""); setEstado("guardando");
    try {
      const r = await fetch("/api/zona", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ municipalityId: Number(mun) }) });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || t("zona.errSave"));
      const p = provs.find((x) => String(x.id) === prov); const m = muns.find((x) => String(x.id) === mun);
      if (p && m) fijar({ municipalityId: m.id, municipalityName: m.name, provinceId: p.id, provinceName: p.name });
      onDone?.();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("zona.errSave"));
    } finally {
      setEstado("");
    }
  };

  const quitar = async () => {
    setEstado("guardando");
    await fetch("/api/zona", { method: "DELETE" }).catch(() => null);
    fijar(null);
    setEstado("");
    onDone?.();
    router.refresh();
  };

  const nombres = (l: { name: string }[]) => l.map((x) => x.name).join(", ");

  return (
    <form onSubmit={guardar} noValidate className="space-y-3">
      <div className={`grid gap-3 ${compacto ? "" : "sm:grid-cols-2"}`}>
        <label className="block space-y-1" htmlFor={`${id}-p`}>
          <span className="text-xs font-bold uppercase tracking-wide text-slate-600">{t("zona.province")}</span>
          <select id={`${id}-p`} className="input-select min-h-12 w-full" value={prov} disabled={estado === "cargando"}
            aria-invalid={error === t("zona.errProvince") || undefined}
            onChange={(e) => { setProv(e.target.value); setMun(""); setError(""); }}>
            <option value="">{estado === "cargando" ? t("zona.loading") : t("zona.chooseProvince")}</option>
            {provs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="block space-y-1" htmlFor={`${id}-m`}>
          <span className="text-xs font-bold uppercase tracking-wide text-slate-600">{t("zona.municipality")}</span>
          <select id={`${id}-m`} className="input-select min-h-12 w-full" value={mun} disabled={!prov || !muns.length}
            aria-invalid={error === t("zona.errMunicipality") || undefined}
            onChange={(e) => { setMun(e.target.value); setError(""); }}>
            <option value="">{prov && !muns.length ? t("zona.loading") : t("zona.chooseMunicipality")}</option>
            {muns.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
      </div>

      {vista && tiendas.length > 0 && (
        <p className={`zona-aviso ${vista.tipo === "ninguna" ? "zona-aviso-lejos" : ""}`} aria-live="polite">
          <Icon name={vista.tipo === "ninguna" ? "truck" : "pin"} size={16} />
          <span>
            {vista.tipo === "municipio" && t("zona.previewMunicipality").replace("{tiendas}", nombres(vista.lista))}
            {vista.tipo === "provincia" && t("zona.previewProvince").replace("{tiendas}", nombres(vista.lista))}
            {vista.tipo === "ninguna" && (vista.lista.length ? t("zona.previewNone").replace("{tienda}", nombres(vista.lista)) : t("zona.previewNoneGeneric"))}
          </span>
        </p>
      )}

      {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button type="submit" className="btn btn-primary min-h-12 flex-1 sm:flex-none" disabled={estado !== ""}>
          {estado === "guardando" ? <Icon name="spinner" size={16} className="animate-spin" /> : <Icon name="check" size={16} />}
          {t("zona.save")}
        </button>
        {zona && <button type="button" onClick={quitar} className="btn btn-ghost min-h-12" disabled={estado !== ""}>{t("zona.clear")}</button>}
        <a href="/tiendas" className="ml-auto inline-flex min-h-12 items-center gap-1 text-sm font-semibold text-[color:var(--color-action)] hover:underline">
          {t("zona.seeStores")} <Icon name="chevronRight" size={14} />
        </a>
      </div>
    </form>
  );
}
