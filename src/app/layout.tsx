import "./globals.css";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SITE, WHATSAPP, telefono, type Red } from "@/lib/site";
import { getRedes } from "@/lib/menu-server";
import { SITE_URL, jsonLd } from "@/lib/seo";
import { PreferencesProvider } from "@/components/site/Preferences";
import NavProgress from "@/components/site/NavProgress";
import { getLang, getT } from "@/lib/i18n";
import { diccionarioGlobal } from "@/lib/i18n-cliente";
import { getUbicacionTienda } from "@/lib/ubicacion-server";
import { calleDe, type Ubicacion } from "@/lib/ubicacion";

// Fuentes autoalojadas (variables) para que el build no dependa de la red de Google Fonts.
// Archivo con eje de anchura (100–125 %): los titulares van en su versión
// expandida, como los rótulos de neumáticos y talleres. Si el fichero ancho no
// llegara a la compilación, queda el Archivo normal y nada se rompe.
const archivo = localFont({
  src: "./fonts/archivo-latin.woff2", weight: "500 900", variable: "--font-archivo", display: "swap",
  declarations: [{ prop: "font-stretch", value: "100% 125%" }],
});
const manrope = localFont({ src: "./fonts/manrope-latin.woff2", weight: "400 700", variable: "--font-manrope", display: "swap" });
const mono = localFont({ src: "./fonts/jetbrains-latin.woff2", weight: "500 600", variable: "--font-mono", display: "swap" });

const site = SITE_URL;

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getT();
  const title = t("meta.title");
  const description = t("meta.description");
  return {
    metadataBase: new URL(site),
    title: { default: title, template: "%s · Impacto Automotriz" },
    description,
    applicationName: "Impacto Automotriz",
    keywords: t("meta.keywords").split(",").map((k) => k.trim()).filter(Boolean),
    // Sin «alternates.languages»: español e inglés comparten URL (el idioma va
    // en una cookie), y un hreflang que apunta dos idiomas a la misma dirección
    // es una señal contradictoria para Google.
    openGraph: {
      type: "website", siteName: "Impacto Automotriz", title, description,
      locale: lang === "en" ? "en_US" : "es_CU",
      // Sin imagen, el enlace compartido sale sin miniatura y los asistentes que
      // citan la página no tienen nada que mostrar.
      images: [{ url: "/brand/logo.png", width: 480, height: 435, alt: "Impacto Automotriz" }],
    },
    twitter: { card: "summary", title, description, images: ["/brand/logo.png"] },
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = { themeColor: "#0b2a5b", colorScheme: "light" };

// Identidad del negocio para buscadores y asistentes de IA: sin esto no hay
// forma fiable de atribuir la tienda a una dirección, un teléfono y un horario
// concretos. El @id permite que las fichas de producto la citen como vendedor.
const organizacion = (tienda: Ubicacion, redes: Red[]) => ({
  "@context": "https://schema.org",
  "@type": "AutoPartsStore",
  "@id": `${site}/#tienda`,
  parentOrganization: { "@id": `${site}/#empresa` },
  name: SITE.nombre,
  legalName: SITE.razonSocial,
  url: site,
  logo: `${site}/brand/logo.png`,
  image: `${site}/brand/logo.png`,
  email: SITE.email,
  telephone: telefono,
  description: "Tienda de Artemisa que vende piezas, repuestos y accesorios para autos, además de triciclos y otros vehículos eléctricos, con envío a las 15 provincias de Cuba.",
  address: {
    "@type": "PostalAddress",
    streetAddress: calleDe(tienda.direccion),
    addressLocality: "Artemisa",
    addressRegion: "Artemisa",
    postalCode: "33800",
    addressCountry: "CU",
  },
  // La dirección y el pin salen del panel (Contacto · mapa). Sin pin no se
  // publican coordenadas: un punto aproximado confunde más que no tenerlo.
  ...(tienda.coords ? { geo: { "@type": "GeoCoordinates", latitude: tienda.coords.lat, longitude: tienda.coords.lon } } : {}),
  hasMap: tienda.verMapa,
  openingHoursSpecification: [{
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    opens: "08:30",
    closes: "16:30",
  }],
  contactPoint: [{
    "@type": "ContactPoint",
    contactType: "customer service",
    telephone: telefono,
    email: SITE.email,
    url: `https://wa.me/${WHATSAPP}`,
    availableLanguage: ["es", "en"],
    areaServed: "CU",
  }],
  ...(redes.length ? { sameAs: redes.map((r) => r.url) } : {}),
  currenciesAccepted: "USD",
  paymentAccepted: "Transferencia bancaria, efectivo",
  areaServed: { "@type": "Country", name: "Cuba" },
  // Política de devoluciones de toda la tienda (Google la lee de aquí para las
  // fichas): 48 horas con fotos y número de pedido, como dice /politicas/devoluciones.
  hasMerchantReturnPolicy: {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "CU",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: 2,
    returnMethod: "https://schema.org/ReturnByMail",
    url: `${site}/politicas/devoluciones`,
  },
});

// La empresa, aparte de la tienda de Artemisa: es quien firma las políticas,
// emite las facturas y responde por la garantía. AutoPartsStore describe el
// local; Organization, a quién pertenece.
const empresa = (tienda: Ubicacion, redes: Red[]) => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${site}/#empresa`,
  name: SITE.nombre,
  legalName: SITE.razonSocial,
  url: site,
  logo: { "@type": "ImageObject", url: `${site}/brand/logo.png`, width: 480, height: 435 },
  email: SITE.email,
  telephone: telefono,
  address: {
    "@type": "PostalAddress",
    streetAddress: calleDe(tienda.direccion),
    addressLocality: "Artemisa",
    addressRegion: "Artemisa",
    postalCode: "33800",
    addressCountry: "CU",
  },
  areaServed: { "@type": "Country", name: "Cuba" },
  ...(redes.length ? { sameAs: redes.map((r) => r.url) } : {}),
  contactPoint: [{
    "@type": "ContactPoint",
    contactType: "customer service",
    telephone: telefono,
    email: SITE.email,
    availableLanguage: ["es", "en"],
    areaServed: "CU",
  }],
  subOrganization: { "@id": `${site}/#tienda` },
});

const sitioWeb = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${site}/#sitio`,
  name: SITE.nombre,
  url: site,
  inLanguage: ["es", "en"],
  publisher: { "@id": `${site}/#empresa` },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${site}/catalogo?q={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
};

// Los textos del panel (adm.*) se quedan fuera: los añade app/admin/layout.tsx.
// En la tienda eran casi la mitad del diccionario y engordaban cada página.

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // El idioma viaja en la cookie para que el primer HTML salga ya traducido:
  // los componentes cliente lo reciben como valor inicial y no cambian al hidratar.
  const [lang, tienda, redes] = await Promise.all([getLang(), getUbicacionTienda(), getRedes().catch(() => [] as Red[])]);
  return (
    <html lang={lang} suppressHydrationWarning className={`${archivo.variable} ${manrope.variable} ${mono.variable}`}>
      <body className="min-h-screen antialiased">
        {/* Antes de pintar: evita el destello blanco al entrar en modo noche. */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{var t=localStorage.getItem("theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.dataset.theme=d?"dark":"light";document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})()` }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd([empresa(tienda, redes), organizacion(tienda, redes), sitioWeb]) }} />
        <PreferencesProvider initialLang={lang} dict={diccionarioGlobal(lang)}><NavProgress />{children}</PreferencesProvider>
      </body>
    </html>
  );
}
