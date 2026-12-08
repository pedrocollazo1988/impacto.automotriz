/**
 * Entrada de la tienda (pedida por Pedro): el logo de Impacto aparece grande y
 * se encoge hasta su tamaño mientras el fondo azul marino se desvanece.
 * - Solo una vez por sesión: el script en línea la quita antes de pintar si ya
 *   se vio, así no hay destello al navegar.
 * - Con «reducir movimiento» no se muestra.
 * - Es CSS puro (sin JS de React): dura 1,3 s y nunca bloquea los clics.
 */
export default function Intro() {
  // No se borra el nodo (React lo volvería a crear al hidratar): se marca <html>
  // y el CSS lo oculta.
  const quitar = `(function(){try{var d=document.documentElement;var m=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;if(m||sessionStorage.getItem('intro-ia')){d.setAttribute('data-sin-intro','');return}sessionStorage.setItem('intro-ia','1')}catch(_){}})();`;
  return (
    <>
      <div id="intro-ia" aria-hidden className="intro-ia">
        <div className="intro-ia-logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark-night.png" alt="" width={260} height={165} className="h-24 w-auto sm:h-32" />
          <p className="mt-4 font-display text-2xl font-extrabold uppercase tracking-[0.04em] sm:text-4xl">
            <span className="text-white">Impacto</span> <span className="font-bold text-[#c9cdd3]">Automotriz</span>
          </p>
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: quitar }} />
    </>
  );
}
