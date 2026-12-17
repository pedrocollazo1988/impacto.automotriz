"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/brand/Icon";
import { waHref } from "@/lib/site";
import { usePreferences } from "@/components/site/Preferences";
import BackToTop from "@/components/site/BackToTop";

// El rail solo tiene sentido cuando la página ya se desplazó: en reposo tapa
// contenido y ofrece acciones que el usuario todavía no necesita.
const UMBRAL = 140;

// Barra lateral de la casa: cápsula azul marino con raya naranja arriba,
// iconos blancos que se rellenan de naranja al pasar y, abajo, «volver arriba»
// rodeado de un anillo naranja que marca cuánto se ha leído de la página.
const base = "rail-btn group";
const etiqueta = "rail-etiqueta";

export default function ActionRail() {
  const { t } = usePreferences();
  const [visible, setVisible] = useState(false);
  const [avance, setAvance] = useState(0);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      setVisible(window.scrollY > UMBRAL);
      const total = document.documentElement.scrollHeight - window.innerHeight;
      setAvance(total > 0 ? Math.min(1, Math.max(0, window.scrollY / total)) : 0);
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <nav
      aria-label={t("chrome.quickActions")}
      aria-hidden={!visible}
      inert={!visible}
      style={{ ["--avance" as string]: avance }}
      className={`fixed right-2 top-1/2 z-40 hidden -translate-y-1/2 transition-all duration-300 ease-out motion-reduce:transition-none sm:right-4 sm:block print:hidden ${
        visible ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-4 opacity-0"
      }`}
    >
      <div className="rail-lateral">
        <Link href="/preguntas-frecuentes" aria-label={t("rail.faq")} className={base}>
          <Icon name="info" size={19} />
          <span className={etiqueta}>{t("rail.faq")}</span>
        </Link>
        <a href={waHref(t("chrome.waMessage"))} target="_blank" rel="noopener" aria-label={t("rail.whatsapp")} className={base}>
          <Icon name="whatsapp" size={19} />
          <span className={etiqueta}>{t("rail.whatsapp")}</span>
        </a>
        <span className="rail-anillo">
          <BackToTop floating={false} threshold={0} label={t("rail.up")} className="rail-arriba" />
        </span>
      </div>
    </nav>
  );
}
