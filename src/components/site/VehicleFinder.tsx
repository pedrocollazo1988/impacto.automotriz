"use client";
import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";

const MAKES = ["Toyota", "Hyundai", "Kia", "Nissan", "Chevrolet", "Peugeot", "Renault", "Fiat", "Suzuki", "Mitsubishi", "Volkswagen", "Ford"];
const YEARS = Array.from({ length: 30 }, (_, i) => new Date().getFullYear() - i);

export type CategoriaFinder = { slug: string; nombre: string };

// Buscador del banner con dos pestañas, como las tiendas de recambios de
// referencia: «Por vehículo» (marca, modelo y año → filtros de compatibilidad)
// y «Por pieza» (nombre o referencia y categoría → búsqueda del catálogo).
// Con «ancho» ocupa todo el banner en escritorio: pestañas a la izquierda y
// campos y botón en una sola fila, como la barra de vehículo de las tiendas de recambios.
export default function VehicleFinder({ categorias = [], ancho = false }: { categorias?: CategoriaFinder[]; ancho?: boolean }) {
  const { t } = usePreferences();
  const router = useRouter();
  const id = useId();
  const [modo, setModo] = useState<"vehiculo" | "pieza">("vehiculo");
  const [make, setMake] = useState(""); const [model, setModel] = useState(""); const [year, setYear] = useState("");
  const [q, setQ] = useState(""); const [cat, setCat] = useState("");

  const buscar = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (modo === "vehiculo") {
      if (make) p.set("make", make); if (model.trim()) p.set("model", model.trim()); if (year) p.set("year", year);
    } else {
      if (q.trim()) p.set("q", q.trim()); if (cat) p.set("categoria", cat);
    }
    const qs = p.toString();
    router.push(qs ? `/catalogo?${qs}` : "/catalogo");
  };

  const pestañas = [
    { k: "vehiculo" as const, icono: "car", texto: t("finder.byVehicle") },
    { k: "pieza" as const, icono: "wrench", texto: t("finder.byPart") },
  ];
  // Flechas izquierda/derecha entre pestañas, como pide el patrón de pestañas.
  const teclas = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const otro = modo === "vehiculo" ? "pieza" : "vehiculo";
    setModo(otro);
    document.getElementById(`${id}-tab-${otro}`)?.focus();
  };

  return (
    <div className={`buscador card relative overflow-hidden${ancho ? " buscador-ancho" : ""}`}>
      <div role="tablist" aria-label={t("finder.title")} className="buscador-tabs" onKeyDown={teclas}>
        {pestañas.map((p) => (
          <button key={p.k} type="button" role="tab" id={`${id}-tab-${p.k}`} aria-controls={`${id}-panel`}
            aria-selected={modo === p.k} tabIndex={modo === p.k ? 0 : -1} onClick={() => setModo(p.k)} className="buscador-tab">
            <Icon name={p.icono} size={17} /> {p.texto}
          </button>
        ))}
      </div>
      <form id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${modo}`} onSubmit={buscar} className="p-5 sm:p-6">
        <p className="text-xs text-slate-500">{modo === "vehiculo" ? t("finder.subtitle") : t("finder.partSubtitle")}</p>
        <div className="buscador-fila">
        {modo === "vehiculo" ? (
          <div className="buscador-campos mt-3">
            <div>
              <label htmlFor={`${id}-marca`} className="eyebrow !text-[10px] text-slate-500">{t("finder.make")}</label>
              <select id={`${id}-marca`} className="input-select mt-1" value={make} onChange={(e) => setMake(e.target.value)}>
                <option value="">{t("finder.anyMake")}</option>
                {MAKES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-modelo`} className="eyebrow !text-[10px] text-slate-500">{t("finder.model")}</label>
              <input id={`${id}-modelo`} className="input mt-1" placeholder="Corolla…" value={model} onChange={(e) => setModel(e.target.value)} />
            </div>
            <div>
              <label htmlFor={`${id}-anio`} className="eyebrow !text-[10px] text-slate-500">{t("finder.year")}</label>
              <select id={`${id}-anio`} className="input-select mt-1" value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">—</option>
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
        ) : (
          <div className="buscador-campos buscador-campos-pieza mt-3">
            <div>
              <label htmlFor={`${id}-q`} className="eyebrow !text-[10px] text-slate-500">{t("finder.part")}</label>
              <input id={`${id}-q`} className="input mt-1" type="search" placeholder={t("finder.partPlaceholder")} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div>
              <label htmlFor={`${id}-cat`} className="eyebrow !text-[10px] text-slate-500">{t("finder.category")}</label>
              <select id={`${id}-cat`} className="input-select mt-1" value={cat} onChange={(e) => setCat(e.target.value)}>
                <option value="">{t("finder.anyCategory")}</option>
                {categorias.map((c) => <option key={c.slug} value={c.slug}>{c.nombre}</option>)}
              </select>
            </div>
          </div>
        )}
        <button type="submit" className="btn btn-emphasis buscador-enviar mt-4 w-full">
          <Icon name="search" size={18} /> {modo === "vehiculo" ? t("finder.search") : t("finder.searchPart")}
        </button>
        </div>
      </form>
    </div>
  );
}
