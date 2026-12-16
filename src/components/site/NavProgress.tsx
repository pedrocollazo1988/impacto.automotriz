"use client";
import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Barra fina arriba de la pantalla que aparece en el mismo instante del clic en
 * un enlace interno y se va cuando la página nueva ya está pintada. Las páginas
 * de la tienda se generan en el servidor (idioma por cookie) y tardan 0,3–0,9 s
 * en llegar; sin esta señal el clic parecía no haber hecho nada.
 */
function Barra() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [activa, setActiva] = useState(false);

  // Página nueva pintada: se cierra la barra.
  useEffect(() => { setActiva(false); }, [pathname, search]);

  useEffect(() => {
    const alClic = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // ancla o misma página
      setActiva(true);
    };
    // Atrás / adelante del navegador también navegan.
    const alVolver = () => setActiva(true);
    document.addEventListener("click", alClic, true);
    window.addEventListener("popstate", alVolver);
    return () => { document.removeEventListener("click", alClic, true); window.removeEventListener("popstate", alVolver); };
  }, []);

  // Si algo falla y la página no cambia, la barra no se queda colgada.
  useEffect(() => {
    if (!activa) return;
    const id = setTimeout(() => setActiva(false), 12000);
    return () => clearTimeout(id);
  }, [activa]);

  return <div aria-hidden className="nav-progress" data-activa={activa ? "true" : "false"} />;
}

export default function NavProgress() {
  return <Suspense fallback={null}><Barra /></Suspense>;
}
