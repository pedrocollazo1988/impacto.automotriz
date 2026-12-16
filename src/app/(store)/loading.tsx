import { getT } from "@/lib/i18n";

// Esqueleto de las páginas internas mientras llega la respuesta del servidor.
// Next lo muestra en el mismo instante del clic (va precargado con el enlace),
// así el visitante ve que la tienda respondió aunque los datos tarden un poco.
// Copia la cabecera clara de las páginas internas para que nada salte al llegar.
export default async function Cargando() {
  const { t } = await getT();
  return (
    <div aria-busy="true" aria-label={t("common.loadingPage")} className="min-h-svh">
      <div className="page-hero">
        <div className="container-x page-hero-in">
          <div className="skel h-3 w-32" />
          <div className="skel mt-4 h-9 w-2/3 max-w-xl" />
          <div className="skel mt-4 h-4 w-full max-w-2xl" />
        </div>
      </div>
      <div className="container-x grid grid-cols-2 gap-4 py-10 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-2.5">
            <div className="skel aspect-square w-full !rounded-xl" />
            <div className="skel h-3 w-16" />
            <div className="skel h-4 w-full" />
            <div className="skel h-6 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
