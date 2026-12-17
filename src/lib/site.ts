// Datos de contacto y navegación del sitio, en un solo lugar para que
// cabecera, pie y páginas nuevas no se contradigan.

export const SITE = {
  nombre: "Impacto Automotriz",
  razonSocial: "Impacto Automotriz S.U.R.L.",
  direccion: "Calle 33 No. 4008 e/ 40 y 42, Artemisa, Cuba",
  email: "ventas@impactoautomotriz.com",
  horario: "Lunes a viernes de 8:30 a 16:30",
  horarioEn: "Monday to Friday, 8:30 am to 4:30 pm",
} as const;

/** Sucursal de Artemisa (datos de Pedro, dic 2026). Sus teléfonos son los de
 *  la tienda física; el de la cabecera y WhatsApp sigue siendo `telefono`. */
export const SUCURSAL = {
  nombre: "Impacto Automotriz S.U.R.L. (Tienda Artemisa)",
  telefonos: ["+53 50387663", "+53 49367806"],
} as const;

/** Perfiles de la tienda en redes sociales. Solo se muestran (pie, barra
 *  superior y datos para buscadores) los que tienen URL: nada de enlaces a "#". */
export type Red = { red: "instagram" | "facebook"; nombre: string; url: string };
/** Valores de reserva: lo normal es ponerlos en Panel → Contenido → Contacto · redes sociales. */
export const REDES_PERFILES: Red[] = [
  { red: "instagram", nombre: "Instagram", url: "" },
  { red: "facebook", nombre: "Facebook", url: "" },
];

/** Número de WhatsApp de atención, en formato internacional sin signos. */
export const WHATSAPP = "5354099988";
export const telefono = "+53 5 4099988";

/** Enlace a WhatsApp con un mensaje opcional ya escrito. */
export const waHref = (texto?: string) =>
  `https://wa.me/${WHATSAPP}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;

export type Enlace = { href: string; label: string; descripcion?: string };

/** Menú principal, con la agrupación de MCV: tienda, empresa y servicios. */
export const NAV_PRINCIPAL: Enlace[] = [
  { href: "/catalogo", label: "Catálogo" },
  { href: "/ofertas", label: "Ofertas" },
  { href: "/marcas-y-modelos", label: "Marcas y modelos" },
  { href: "/despiece", label: "Despiece" },
  { href: "/blog", label: "Blog" },
  { href: "/novedades", label: "Novedades" },
  { href: "/contacto", label: "Contacto" },
];

/** Servicios, como la columna "Nuestros servicios" de MCV. */
export const SERVICIOS: (Enlace & { clave: string })[] = [
  { href: "/renta", clave: "footer.svcRent", label: "Renta y leasing", descripcion: "Flotas y vehículos eléctricos por temporada, con mantenimiento incluido." },
  { href: "/transportacion-de-carga", clave: "footer.svcFreight", label: "Transportación de carga", descripcion: "Traslado de mercancía, piezas y equipos con seguimiento." },
  { href: "/servicios", clave: "footer.svcAfterSales", label: "Postventa", descripcion: "Mantenimiento, diagnóstico y reparación con repuestos originales." },
  { href: "/catalogo", clave: "footer.svcParts", label: "Recambio vehicular", descripcion: "Partes, piezas y accesorios con compatibilidad por vehículo." },
  { href: "/servicios", clave: "footer.svcAdvice", label: "Asesoría técnica", descripcion: "Te decimos qué pieza necesitas antes de comprarla." },
];

/** Enlaces de la franja superior y del pie. */
export const NAV_EMPRESA: Enlace[] = [
  { href: "/nosotros", label: "Nosotros" },
  { href: "/tiendas", label: "Tiendas" },
  { href: "/blog", label: "Blog" },
  { href: "/blog#suscribirme", label: "Suscríbete" },
  { href: "/novedades", label: "Novedades" },
  { href: "/testimonios", label: "Testimonios" },
  { href: "/preguntas-frecuentes", label: "Preguntas frecuentes" },
];
