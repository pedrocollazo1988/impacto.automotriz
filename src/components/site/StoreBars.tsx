import { getVehiclesCached } from "@/lib/despiece";
import DepartamentosBar from "./DepartamentosBar";
import MiVehiculoBar from "@/components/despiece/MiVehiculoBar";
import { versionVehiculo } from "@/lib/datos-i18n";
import { getLang } from "@/lib/i18n";

// Barras que acompañan a la cabecera en todas las páginas. En la portada se
// pintan después del carrusel; en el resto, justo antes del contenido.
export default async function StoreBars() {
  const [vehicles, lang] = await Promise.all([getVehiclesCached().catch(() => []), getLang()]);
  return (
    // Una sola franja: en escritorio, categorías a la izquierda y el vehículo a
    // la derecha; en móvil, el vehículo baja a una segunda línea de la misma
    // franja. Antes eran dos barras completas una encima de otra.
    <div className="border-b border-slate-200 bg-white print:hidden">
      <div className="container-x flex flex-col lg:flex-row lg:items-center lg:gap-4">
        <div className="min-w-0 flex-1"><DepartamentosBar bare /></div>
        <MiVehiculoBar inline vehicles={vehicles.map((v) => ({ slug: v.slug, brand: v.brand, model: v.model, version: versionVehiculo(v, lang) }))} />
      </div>
    </div>
  );
}
