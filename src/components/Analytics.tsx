"use client";
import Script from "next/script";
import { useConsentimiento } from "@/lib/consentimiento";

// Google Analytics 4 solo se carga si NEXT_PUBLIC_GA_ID está definido Y la
// persona acepta la analítica en el aviso de cookies (AvisoCookies).
export default function Analytics() {
  const id = process.env.NEXT_PUBLIC_GA_ID;
  const { listo, c } = useConsentimiento();
  if (!id || !listo || !c?.analitica) return null;
  return (<>
    <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
    <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id}',{anonymize_ip:true});`}</Script>
  </>);
}
