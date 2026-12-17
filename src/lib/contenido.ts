// Contenido editable de la web pública.
//
// Cada sección tiene una clave estable y una lista de campos. Las páginas leen
// con `leerSeccion`, que devuelve el valor guardado en el panel o, si aún no hay
// nada guardado, el texto por defecto de aquí. Así la web nunca aparece vacía y
// el panel puede empezar a editar sin sembrar nada a mano.
//
// Este módulo lo importan páginas de servidor y el editor del panel: no debe
// tocar APIs de navegador.

import { BLOG_ARTICLES } from "./blog";
import { NAV_EMPRESA, NAV_PRINCIPAL, SITE, telefono } from "./site";

export type Campo = {
  key: string;
  label: string;
  tipo?: "texto" | "parrafo" | "icono" | "url" | "imagen";
  /** Ancho completo en el editor, para los textos largos. */
  ancho?: boolean;
};

export type Seccion = {
  key: string;
  label: string;
  descripcion: string;
  /** Campos de la sección (encabezado). */
  campos: Campo[];
  /** Campos de cada elemento de la lista. Vacío = sección de un solo bloque. */
  camposItem?: Campo[];
  maxItems?: number;
  /** Valores de fábrica. Se usan mientras el panel no haya guardado nada. */
  defecto: { eyebrow?: string; title?: string; subtitle?: string; items?: Item[] };
};

export type Item = {
  icono?: string;
  titulo?: string;
  texto?: string;
  href?: string;
  imagen?: string;
  /** Campos de las guías del blog. `href` es el slug y `titulo`/`texto` el título y el extracto. */
  fecha?: string;
  marca?: string;
  lectura?: string;
  /** Párrafos separados por una línea en blanco. */
  parrafos?: string;
  /** Puntos clave, uno por línea. */
  puntos?: string;
};

export type Bloque = { eyebrow: string; title: string; subtitle: string; items: Item[]; visible: boolean };

const tituloTexto: Campo[] = [
  { key: "titulo", label: "Título", ancho: true },
  { key: "texto", label: "Texto", tipo: "parrafo", ancho: true },
];

const conIcono: Campo[] = [{ key: "icono", label: "Icono", tipo: "icono" }, ...tituloTexto];

export const SECCIONES: Seccion[] = [
  {
    key: "menu-principal",
    label: "Menú · principal",
    descripcion: "Los enlaces del menú principal de la cabecera. Cambia la etiqueta o el enlace de cada uno, o añade nuevos.",
    campos: [],
    camposItem: [
      { key: "titulo", label: "Etiqueta" },
      { key: "href", label: "Enlace", tipo: "url" },
    ],
    maxItems: 12,
    defecto: { items: NAV_PRINCIPAL.map(({ href, label }) => ({ titulo: label, href })) },
  },
  {
    key: "menu-empresa",
    label: "Menú · empresa",
    descripcion: "Los enlaces de empresa de la franja superior y del pie: quiénes somos, novedades, testimonios y preguntas frecuentes.",
    campos: [],
    camposItem: [
      { key: "titulo", label: "Etiqueta" },
      { key: "href", label: "Enlace", tipo: "url" },
    ],
    maxItems: 12,
    defecto: { items: NAV_EMPRESA.map(({ href, label }) => ({ titulo: label, href })) },
  },
  {
    key: "portada-valor",
    label: "Portada · ventajas",
    descripcion: "Las tarjetas de «Por qué comprar aquí» de la portada.",
    campos: [{ key: "title", label: "Título (solo lectores de pantalla)", ancho: true }],
    camposItem: conIcono,
    maxItems: 8,
    defecto: {
      title: "Por qué comprar en Impacto Automotriz",
      items: [
        { icono: "car", titulo: "Compatibilidad con tu vehículo", texto: "Guarda tu garaje y filtra solo las piezas que encajan con tu marca, modelo y año." },
        { icono: "truck", titulo: "Entrega en toda Cuba", texto: "Domicilio, mensajería, punto acordado o recogida en tienda, con tarifas por provincia y municipio." },
        { icono: "card", titulo: "Pago sin riesgo", texto: "Sin tarjeta en la web: confirmamos tu pedido contigo y pagas por transferencia o en efectivo. Comprobante de cada pedido." },
      ],
    },
  },
  {
    key: "portada-confianza",
    label: "Portada · franja de confianza",
    descripcion: "La franja corta de cuatro motivos, justo bajo la cabecera.",
    campos: [],
    camposItem: conIcono,
    maxItems: 4,
    defecto: {
      items: [
        { icono: "shield", titulo: "Pago seguro", texto: "Transferencia o al recibir" },
        { icono: "truck", titulo: "Entrega en Cuba", texto: "Las 15 provincias" },
        { icono: "refresh", titulo: "Garantía", texto: "30 días para reclamar" },
        { icono: "phone", titulo: "Asesoría", texto: "Te decimos qué pieza es" },
      ],
    },
  },
  {
    key: "portada-accesos",
    label: "Portada · accesos rápidos",
    descripcion: "Los cuatro botones grandes de la portada.",
    campos: [],
    camposItem: [...conIcono, { key: "href", label: "Enlace", tipo: "url" }],
    maxItems: 8,
    defecto: {
      items: [
        { icono: "grid", titulo: "Tienda virtual", texto: "Todo el catálogo con filtros por vehículo", href: "/catalogo" },
        { icono: "layers", titulo: "Despiece", texto: "Localiza la pieza sobre el plano", href: "/despiece" },
        { icono: "truck", titulo: "Transportación de carga", texto: "Traslado de mercancía y piezas con seguimiento", href: "/transportacion-de-carga" },
        { icono: "car", titulo: "Marcas y modelos", texto: "Consulta qué tenemos para tu vehículo", href: "/marcas-y-modelos" },
      ],
    },
  },
  {
    key: "servicios-postventa",
    label: "Servicios · postventa",
    descripcion: "Las tarjetas de servicios de posventa.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título de la página", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: conIcono,
    maxItems: 8,
    defecto: {
      eyebrow: "Qué hacemos",
      title: "Servicios",
      subtitle: "Además de vender piezas, te acompañamos después: mantenimiento, diagnóstico, reparación y asesoría para tu vehículo o tu flota.",
      items: [
        { icono: "wrench", titulo: "Mantenimiento preventivo", texto: "Revisión por kilometraje, cambio de filtros, líquidos y frenos con repuestos del catálogo." },
        { icono: "gauge", titulo: "Diagnóstico y reparación", texto: "Localizamos la avería y te decimos qué pieza hace falta antes de tocar nada." },
        { icono: "battery", titulo: "Sistemas eléctricos", texto: "Baterías, cargadores y motor de vehículos eléctricos y triciclos." },
        { icono: "shield", titulo: "Garantía de piezas", texto: "Cada repuesto que vendemos está respaldado; si falla, lo revisamos." },
      ],
    },
  },
  {
    key: "nosotros-valores",
    label: "Nosotros · valores",
    descripcion: "Las tarjetas de «Lo que nos distingue».",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título de la página", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: conIcono,
    maxItems: 8,
    defecto: {
      eyebrow: "Quiénes somos",
      title: "Repuestos para tu carro, desde Artemisa a toda Cuba",
      subtitle: "Impacto Automotriz S.U.R.L. vende partes, piezas y accesorios para carros, además de triciclos y otros vehículos eléctricos. Cada ficha dice para qué marca, modelo y año sirve la pieza, y si te queda alguna duda nos escribes antes de pagar. Enviamos a las 15 provincias.",
      items: [
        { icono: "shield", titulo: "Piezas con garantía", texto: "Si una pieza sale defectuosa, nos escribes con el número de pedido y la revisamos." },
        { icono: "car", titulo: "Asesoría real", texto: "Te ayudamos a identificar la pieza correcta según la marca, modelo y año de tu vehículo." },
        { icono: "bolt", titulo: "Movilidad eléctrica", texto: "Vendemos y rentamos triciclos y vehículos eléctricos, con sus baterías, cargadores y repuestos." },
        { icono: "truck", titulo: "Entrega nacional", texto: "Entrega a domicilio, mensajería a otra provincia o recogida en la tienda, y puedes seguir el pedido en línea." },
      ],
    },
  },
  {
    key: "nosotros-cifras",
    label: "Nosotros · cifras",
    descripcion: "Los contadores de la página «Nosotros».",
    campos: [],
    camposItem: [{ key: "titulo", label: "Cifra" }, { key: "texto", label: "Qué representa" }],
    maxItems: 6,
    defecto: {
      items: [
        { titulo: "+100", texto: "productos en catálogo" },
        { titulo: "15", texto: "provincias con entrega" },
        { titulo: "24/7", texto: "pedidos en línea" },
        { titulo: "4", texto: "formas de pago" },
      ],
    },
  },
  {
    key: "contacto-datos",
    label: "Contacto · datos",
    descripcion: "Los datos de contacto y la dirección de la tienda.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [...conIcono, { key: "href", label: "Enlace (opcional)", tipo: "url" }],
    maxItems: 8,
    defecto: {
      eyebrow: "Atención al cliente",
      title: "Estamos para ayudarte",
      subtitle: "Escríbenos por WhatsApp con la marca, modelo y año de tu carro, o mándanos un correo. Respondemos en horario de tienda.",
      items: [
        { icono: "mail", titulo: "Correo", texto: SITE.email },
        { icono: "clock", titulo: "Horario", texto: SITE.horario },
        { icono: "pin", titulo: "Tienda", texto: `${SITE.direccion}. Código postal 33800.` },
      ],
    },
  },
  {
    key: "faq",
    label: "Preguntas frecuentes",
    descripcion: "Las preguntas y respuestas. También alimentan los datos estructurados de Google.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [
      { key: "titulo", label: "Pregunta", ancho: true },
      { key: "texto", label: "Respuesta", tipo: "parrafo", ancho: true },
    ],
    maxItems: 30,
    defecto: {
      eyebrow: "Ayuda",
      title: "Preguntas frecuentes",
      subtitle: "Todo lo que necesitas saber antes de comprar: compatibilidad, cómo hacer el pedido, pago, entrega y garantía.",
      items: [
        { titulo: "¿Cómo sé si una pieza es compatible con mi vehículo?", texto: "En cada ficha indicamos las marcas, modelos y años compatibles. Puedes buscar por vehículo desde el inicio o guardar tu vehículo en «Mi garaje» para ver solo lo que le sirve. Si te queda alguna duda, escríbenos por WhatsApp con la marca, el modelo y el año antes de comprar." },
        { titulo: "¿No encuentras la pieza que buscas?", texto: "Escríbenos por WhatsApp con la marca, el modelo, el año y, si puedes, una foto de la pieza o su código. Te decimos si la tenemos, si podemos conseguirla o qué alternativa compatible te sirve." },
        { titulo: "¿Puedo comprar sin crear una cuenta?", texto: "Sí. Puedes comprar como invitado: solo te pedimos tu nombre, teléfono, correo y la dirección de entrega (o que elijas recoger en la tienda). La cuenta es opcional y te permite ver tu historial de pedidos, guardar tu garaje y tu lista de deseos." },
        { titulo: "¿Cómo hago un pedido?", texto: "Añade los productos al carrito, elige cómo quieres recibirlos y confirma tus datos. Al terminar recibes un número de pedido. Después te contactamos por WhatsApp o por teléfono para confirmar la existencia, el costo del envío y el total." },
        { titulo: "¿Cómo pago mi pedido?", texto: "Por ahora no cobramos en línea: no te pedimos datos de tarjeta en la web. Cuando confirmamos tu pedido te indicamos cómo pagar: por transferencia bancaria, en efectivo al recibirlo donde esté disponible o en nuestra tienda de Artemisa." },
        { titulo: "¿Cuánto tiempo se guarda mi carrito?", texto: "Los productos de tu carrito se guardan 24 horas. Pasado ese tiempo el carrito se vacía solo, para que la existencia quede libre para otros clientes. Si un producto se agota antes, te avisamos al confirmar." },
        { titulo: "¿Qué pasa si no pago el pedido?", texto: "Reservamos las piezas de tu pedido durante 24 horas. Si en ese plazo no se confirma el pago, el pedido se anula y las unidades vuelven a estar a la venta. Los pedidos con pago contra entrega no caducan: se cobran al entregarlos." },
        { titulo: "¿Hacen entregas en toda Cuba?", texto: "Sí, enviamos a las 15 provincias. Ofrecemos entrega a domicilio, mensajería a otras provincias, entrega en un punto acordado y recogida en nuestra tienda de Artemisa. Las opciones disponibles dependen de tu provincia y municipio." },
        { titulo: "¿Cuánto cuesta el envío y cuánto tarda?", texto: "El costo y el plazo estimado se calculan al elegir la provincia, el municipio y el método de entrega, antes de confirmar el pedido. Algunos métodos son gratuitos a partir de un importe mínimo de compra." },
        { titulo: "¿Cómo sigo el estado de mi pedido?", texto: "Con tu número de pedido puedes consultarlo en «Rastrear mi pedido», en el enlace que te enviamos o en «Mi cuenta» si tienes una. Te avisamos por correo cada vez que cambia de estado." },
        { titulo: "¿Las piezas tienen garantía?", texto: "Sí. Tienes 30 días desde la entrega para reclamar por un defecto de fabricación. Si la pieza llega dañada o no es la que pediste, avísanos en las primeras 48 horas con fotos y tu número de pedido. La garantía no cubre el desgaste normal, una instalación incorrecta ni los daños por accidente." },
        { titulo: "¿Tienen tienda física?", texto: "Sí, en Calle 33 No. 4008 e/ 40 y 42, Artemisa, Cuba. Atendemos de lunes a viernes de 8:30 a 16:30. Puedes recoger allí tu pedido sin costo de envío." },
        { titulo: "¿Tienen factura o comprobante?", texto: "Sí, cada pedido genera un comprobante imprimible que puedes guardar como PDF desde la página del pedido." },
        { titulo: "¿Qué es el visor 3D y la realidad aumentada?", texto: "En algunos productos puedes girar, acercar y ver la pieza en pantalla completa. En móviles compatibles puedes verla en tu espacio real con la realidad aumentada. Si el modelo no puede mostrarse, verás la fotografía de respaldo." },
      ],
    },
  },
  {
    key: "garantia-plazos",
    label: "Garantía · condiciones",
    descripcion: "Los puntos de «Qué cubre la garantía».",
    campos: [],
    camposItem: conIcono,
    maxItems: 8,
    defecto: {
      items: [
        { icono: "clock", titulo: "30 días", texto: "Desde la fecha de entrega para reclamar por defecto de fabricación." },
        { icono: "wrench", titulo: "Piezas y mano de obra", texto: "Si la pieza falla por defecto, la reponemos o devolvemos el importe." },
        { icono: "info", titulo: "No cubre el desgaste", texto: "El uso normal, una instalación incorrecta o daños por accidente no entran en garantía." },
      ],
    },
  },
  {
    key: "portada-hero",
    label: "Portada · encabezado",
    descripcion: "El texto principal, los botones y las cifras de la portada.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título (una línea por renglón)", tipo: "parrafo", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [...conIcono, { key: "href", label: "Enlace (vacío = cifra)", tipo: "url" }],
    maxItems: 8,
    defecto: {
      eyebrow: "{total}+ productos en catálogo",
      title: "La pieza correcta\npara tu vehículo,\na la primera.",
      subtitle: "Catálogo de partes, piezas y accesorios con compatibilidad por vehículo y pago en línea.",
      items: [
        { icono: "grid", titulo: "Explorar catálogo", texto: "", href: "/catalogo" },
        { icono: "car", titulo: "Buscar por mi vehículo", texto: "", href: "/catalogo?vehiculo=1" },
        { titulo: "Entrega", texto: "En toda Cuba" },
        { titulo: "Pago", texto: "En línea o al recibir" },
        { titulo: "Soporte", texto: "WhatsApp directo" },
      ],
    },
  },
  {
    key: "portada-categorias",
    label: "Portada · categorías",
    descripcion: "Encabezado de la sección de categorías.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: { eyebrow: "Categorías", title: "Compra por tipo de pieza" },
  },
  {
    key: "portada-destacados",
    label: "Portada · destacados",
    descripcion: "Encabezado de los productos destacados.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: { eyebrow: "Lo más buscado", title: "Productos destacados" },
  },
  {
    key: "portada-ofertas",
    label: "Portada · ofertas",
    descripcion: "Encabezado y botón del bloque de ofertas.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [{ key: "titulo", label: "Texto del botón" }, { key: "href", label: "Enlace", tipo: "url" }],
    maxItems: 1,
    defecto: {
      eyebrow: "Precios rebajados",
      title: "Ofertas del momento",
      subtitle: "Piezas y accesorios con descuento por tiempo limitado.",
      items: [{ titulo: "Ver todas las ofertas", href: "/ofertas" }],
    },
  },
  {
    key: "portada-novedades",
    label: "Portada · novedades",
    descripcion: "Encabezado de los últimos productos.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: { eyebrow: "Recién llegado", title: "Novedades" },
  },
  {
    key: "portada-marcas",
    label: "Portada · marcas",
    descripcion: "Texto que introduce la tira de marcas.",
    campos: [{ key: "title", label: "Texto", ancho: true }],
    defecto: { title: "Marcas que vendemos" },
  },
  {
    key: "portada-pasos",
    label: "Portada · cómo comprar",
    descripcion: "Los pasos de «Así compras tu pieza».",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
    ],
    camposItem: conIcono,
    maxItems: 6,
    defecto: {
      eyebrow: "Sin sorpresas",
      title: "Así compras tu pieza",
      items: [
        { icono: "search", titulo: "Busca tu pieza", texto: "Por el catálogo completo o filtrando por marca, modelo y año de tu vehículo." },
        { icono: "check", titulo: "Confirma la compatibilidad", texto: "Cada ficha indica para qué vehículos sirve. Si dudas, te lo revisamos por WhatsApp." },
        { icono: "card", titulo: "Confirma y paga", texto: "Te contactamos para confirmar el pedido y pagas por transferencia o en efectivo al recibir. Recibes tu comprobante." },
        { icono: "truck", titulo: "Recíbela en tu provincia", texto: "Domicilio, mensajería o recogida en tienda, con la tarifa de tu municipio." },
      ],
    },
  },
  {
    key: "portada-cta",
    label: "Portada · cierre",
    descripcion: "El bloque final de «¿No encuentras la pieza?».",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [{ key: "titulo", label: "Texto del botón" }, { key: "href", label: "Enlace", tipo: "url" }],
    maxItems: 4,
    defecto: {
      title: "¿No encuentras la pieza?",
      subtitle: "Escríbenos por WhatsApp con la marca, modelo y año de tu vehículo y te ayudamos a localizarla.",
      items: [
        { titulo: "Contactar ahora", href: "/contacto" },
        { titulo: "Ver catálogo", href: "/catalogo" },
      ],
    },
  },
  {
    key: "contacto-redes",
    label: "Contacto · redes sociales",
    descripcion: "Enlaces a los perfiles de la tienda. Pega la dirección completa del perfil (p. ej. https://www.instagram.com/tu_usuario). Cada botón aparece en el pie y en la barra superior en cuanto tiene enlace; vacío, no se muestra. Google también los lee como perfiles oficiales de la empresa.",
    campos: [
      // Van en los textos de cabecera porque la tabla solo guarda esos tres.
      { key: "eyebrow", label: "Instagram: enlace del perfil", ancho: true },
      { key: "title", label: "Facebook: enlace de la página", ancho: true },
    ],
    defecto: { eyebrow: "", title: "", subtitle: "Perfiles de la tienda en redes sociales." },
  },
  {
    key: "contacto-mapa",
    label: "Contacto · mapa",
    descripcion: "Dirección de la tienda y punto exacto del mapa. Para el pin: en Google Maps deja pulsado (o clic derecho) sobre la puerta de la tienda, copia los números que salen (p. ej. 22.81, -82.76) y pégalos aquí. Si el pin queda vacío, el mapa se centra en el cruce de calles de la dirección.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Dirección", tipo: "parrafo", ancho: true },
      // El pin va en `eyebrow` porque la sección no tiene antetítulo y la tabla
      // solo guarda estos tres textos de cabecera.
      { key: "eyebrow", label: "Pin del mapa: enlace de Google Maps o \"latitud, longitud\"", ancho: true },
    ],
    defecto: { title: "Nuestra tienda", subtitle: SITE.direccion },
  },
  {
    key: "novedades-hero",
    label: "Novedades · encabezado",
    descripcion: "El encabezado de la página de novedades.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Recién llegado",
      title: "Novedades",
      subtitle: "Lo último que ha entrado en el almacén. Ordenado por fecha de alta, para que veas antes que nadie lo que ya está disponible.",
    },
  },
  {
    key: "novedades-vacio",
    label: "Novedades · sin productos",
    descripcion: "El mensaje que se muestra cuando aún no hay productos.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Texto", tipo: "parrafo", ancho: true },
    ],
    defecto: { title: "Sin novedades por ahora", subtitle: "Cuando entre stock nuevo aparecerá aquí." },
  },
  {
    key: "testimonios-hero",
    label: "Testimonios · encabezado",
    descripcion: "El encabezado de la página de testimonios.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Opiniones",
      title: "Testimonios",
      subtitle: "Lo que dicen quienes ya han comprado. Solo publicamos reseñas de compras verificadas, y el administrador puede ocultar las que incumplan las normas.",
    },
  },
  {
    key: "testimonios-vacio",
    label: "Testimonios · sin reseñas",
    descripcion: "El mensaje que se muestra cuando aún no hay reseñas publicadas.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Texto", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      title: "Todavía no hay reseñas publicadas",
      subtitle: "Las reseñas se publican cuando un cliente que ha comprado deja su opinión. Si ya compraste, entra en tu cuenta y valora el producto.",
    },
  },
  {
    key: "nosotros-cta",
    label: "Nosotros · cierre",
    descripcion: "El bloque final de la página «Nosotros».",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [{ key: "titulo", label: "Texto del botón" }, { key: "href", label: "Enlace", tipo: "url" }],
    maxItems: 4,
    defecto: {
      title: "¿Buscas una pieza en concreto?",
      items: [
        { titulo: "Explorar catálogo", href: "/catalogo" },
        { titulo: "Hablar con nosotros", href: "/contacto" },
      ],
    },
  },
  {
    key: "servicios-lineas",
    label: "Servicios · líneas de trabajo",
    descripcion: "Las tarjetas de servicios que aparecen al final de la página.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [...conIcono, { key: "href", label: "Enlace", tipo: "url" }],
    maxItems: 10,
    defecto: {
      title: "Nuestras líneas de trabajo",
      items: [
        { icono: "truck", titulo: "Renta y leasing", texto: "Flotas y vehículos eléctricos por temporada, con mantenimiento incluido.", href: "/renta" },
        { icono: "box", titulo: "Transportación de carga", texto: "Traslado de mercancía, piezas y equipos con seguimiento.", href: "/transportacion-de-carga" },
        { icono: "wrench", titulo: "Postventa", texto: "Mantenimiento, diagnóstico y reparación con repuestos originales.", href: "/servicios" },
        { icono: "grid", titulo: "Recambio vehicular", texto: "Partes, piezas y accesorios con compatibilidad por vehículo.", href: "/catalogo" },
        { icono: "info", titulo: "Asesoría técnica", texto: "Te decimos qué pieza necesitas antes de comprarla.", href: "/servicios" },
      ],
    },
  },
  {
    key: "renta-hero",
    label: "Renta · encabezado",
    descripcion: "El texto y los botones de la cabecera de Renta y leasing.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [...conIcono, { key: "href", label: "Enlace", tipo: "url" }],
    maxItems: 4,
    defecto: {
      eyebrow: "Servicios",
      title: "Renta y leasing de vehículos",
      subtitle: "Accede a un vehículo sin comprarlo. Te damos la unidad, el mantenimiento y el seguro, y tú te quedas con la operación.",
      items: [
        { icono: "truck", titulo: "Servicio de transportación de carga", texto: "", href: "/transportacion-de-carga" },
      ],
    },
  },
  {
    key: "renta-modalidades",
    label: "Renta · modalidades",
    descripcion: "Los planes de renta. La primera línea del texto es el plazo y las siguientes, las ventajas.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [
      { key: "icono", label: "Icono", tipo: "icono" },
      { key: "titulo", label: "Nombre del plan", ancho: true },
      { key: "texto", label: "Plazo y ventajas (una por línea)", tipo: "parrafo", ancho: true },
      { key: "href", label: "Enlace del botón", tipo: "url" },
    ],
    maxItems: 6,
    defecto: {
      title: "Modalidades",
      items: [
        { icono: "truck", titulo: "Renta por temporada", texto: "Desde 1 semana\nVehículo eléctrico o utilitario\nMantenimiento y seguro incluidos\nEntrega en Artemisa o La Habana\nSustitución si hay avería", href: "/contacto" },
        { icono: "card", titulo: "Leasing operativo", texto: "Desde 12 meses\nCuota mensual fija\nSin desembolso inicial grande\nServicio técnico en nuestra red\nOpción de compra al finalizar", href: "/contacto" },
        { icono: "battery", titulo: "Flota eléctrica", texto: "A medida\nEstudio de rutas y autonomía\nCargadores y formación\nMantenimiento preventivo\nInforme mensual de uso", href: "/contacto" },
      ],
    },
  },
  {
    key: "renta-cta",
    label: "Renta · cierre",
    descripcion: "El bloque final para empresas.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [{ key: "titulo", label: "Texto del botón" }, { key: "href", label: "Enlace", tipo: "url" }],
    maxItems: 2,
    defecto: {
      title: "¿Necesitas una flota para tu empresa?",
      subtitle: "Calculamos la cuota según los kilómetros previstos, el número de unidades y el plazo. Escríbenos y te preparamos la propuesta.",
      items: [{ titulo: "Contactar", href: "/contacto" }],
    },
  },
  {
    key: "garantia-hero",
    label: "Garantía · encabezado",
    descripcion: "El encabezado de la página de garantía.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Postventa",
      title: "Reclamar garantía",
      subtitle: "Si una pieza te ha dado problemas, dinos cuál es tu pedido y qué ocurre. Lo revisamos y te damos una solución.",
    },
  },
  {
    key: "carga-hero",
    label: "Carga · encabezado",
    descripcion: "El encabezado de la página de transportación de carga.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Servicios",
      title: "Transportación de carga",
      subtitle: "Movemos mercancía, piezas y equipos con vehículos adecuados, seguimiento y entrega coordinada en toda Cuba.",
    },
  },
  {
    key: "carga-servicios",
    label: "Carga · servicios",
    descripcion: "Las tarjetas de lo que se puede transportar.",
    campos: [{ key: "title", label: "Título", ancho: true }],
    camposItem: conIcono,
    maxItems: 8,
    defecto: {
      title: "Qué trasladamos",
      items: [
        { icono: "box", titulo: "Carga general", texto: "Mercancía, insumos y equipos de tamaño medio." },
        { icono: "wrench", titulo: "Piezas y repuestos", texto: "Partes delicadas, motores y componentes con embalaje protegido." },
        { icono: "truck", titulo: "Puerta a puerta", texto: "Recogida y entrega coordinada según la ruta y la provincia." },
      ],
    },
  },
  {
    key: "carga-cta",
    label: "Carga · cierre",
    descripcion: "El bloque final para solicitar una cotización.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [{ key: "titulo", label: "Texto del botón" }, { key: "href", label: "Enlace", tipo: "url" }],
    maxItems: 2,
    defecto: {
      title: "¿Necesitas mover una carga?",
      subtitle: "Cuéntanos qué llevas, desde dónde y hasta dónde. Te decimos con qué vehículo lo movemos y cuánto cuesta.",
      items: [{ titulo: "Solicitar una cotización", href: "/contacto" }],
    },
  },
  {
    key: "ofertas-hero",
    label: "Ofertas · encabezado",
    descripcion: "El encabezado de la página de ofertas.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Ahorra en tus piezas",
      title: "Ofertas del momento",
      subtitle: "Partes, piezas y accesorios rebajados mientras quede existencia. Al lado de cada precio ves el anterior.",
    },
  },
  {
    key: "ofertas-vacio",
    label: "Ofertas · sin productos",
    descripcion: "El mensaje que se muestra cuando no hay ofertas activas.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Texto", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      title: "Aún no hay ofertas activas",
      subtitle: "Vuelve pronto o explora el catálogo completo mientras tanto.",
    },
  },
  {
    key: "marcas-hero",
    label: "Marcas · encabezado",
    descripcion: "El encabezado de la página de marcas y modelos.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Catálogo por marca",
      title: "Marcas y modelos",
      subtitle: "Consulta qué piezas tenemos para cada marca y encuentra la que encaja con tu vehículo. La disponibilidad cambia a diario, así que confirma con nosotros si no la ves.",
    },
  },
  {
    key: "despiece-hero",
    label: "Despiece · encabezado",
    descripcion: "El encabezado de la página de despiece.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Despiece interactivo",
      title: "Encuentra la pieza exacta",
      subtitle: "Elige tu vehículo y navega por sistemas. Cada número del dibujo abre la ficha de la pieza con su código, sus medidas y el botón de compra, sin riesgo de confundir la versión.",
    },
  },
  {
    key: "catalogo-hero",
    label: "Catálogo · encabezado",
    descripcion: "El encabezado de la página del catálogo.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Tienda",
      title: "Catálogo",
      subtitle: "Piezas, accesorios y transporte eléctrico con compatibilidad por vehículo.",
    },
  },
  {
    key: "politicas-envios",
    label: "Políticas · envíos",
    descripcion: "El contenido de la política de envíos y entrega.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [
      { key: "titulo", label: "Apartado", ancho: true },
      { key: "texto", label: "Texto", tipo: "parrafo", ancho: true },
    ],
    maxItems: 20,
    defecto: {
      title: "Envíos y entrega",
      subtitle: "Cómo llega tu pedido: a domicilio, por mensajería a otra provincia, en un punto acordado o recogido en nuestra tienda de Artemisa.",
      items: [
        { titulo: "Dónde entregamos", texto: "Enviamos a las 15 provincias de Cuba. Las modalidades disponibles en tu zona se muestran al elegir la provincia y el municipio durante la compra." },
        { titulo: "Modalidades", texto: "Entrega a domicilio, mensajería a otras provincias, entrega en un punto acordado y recogida en la tienda. No hace falta crear una cuenta: también puedes comprar como invitado." },
        { titulo: "Tarifas", texto: "El costo del envío se calcula automáticamente según el método elegido, la provincia y el municipio, y lo ves antes de confirmar el pedido. Algunos métodos son gratuitos a partir de un importe mínimo de compra. Recoger en la tienda no tiene costo." },
        { titulo: "Plazos", texto: "El plazo estimado aparece al seleccionar el método de entrega. Preparamos el pedido cuando lo confirmamos contigo y, si no es contra entrega, cuando se recibe el pago. Si surge un retraso, te avisamos por WhatsApp o por correo." },
        { titulo: "Recogida en tienda", texto: "Te avisamos cuando tu pedido esté listo. Puedes recogerlo en Calle 33 No. 4008 e/ 40 y 42, Artemisa, de lunes a viernes de 8:30 a 16:30. Ten a mano tu número de pedido." },
        { titulo: "Al recibir el paquete", texto: "Revisa el paquete en el momento de la entrega. Si llega dañado o falta algo, haz fotos y escríbenos en las primeras 48 horas con tu número de pedido." },
        { titulo: "Seguimiento", texto: "Con tu número de pedido puedes consultar su estado en «Rastrear mi pedido» en cualquier momento. Te avisamos por correo cada vez que cambia de estado." },
      ],
    },
  },
  {
    key: "politicas-devoluciones",
    label: "Políticas · devoluciones",
    descripcion: "El contenido de la política de devoluciones y garantía.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [
      { key: "titulo", label: "Apartado", ancho: true },
      { key: "texto", label: "Texto", tipo: "parrafo", ancho: true },
    ],
    maxItems: 20,
    defecto: {
      title: "Devoluciones y garantía",
      subtitle: "Queremos que compres con confianza. Si una pieza no es la correcta o falla, te damos una solución.",
      items: [
        { titulo: "Garantía de 30 días", texto: "Tienes 30 días desde la fecha de entrega para reclamar por un defecto de fabricación. Si se confirma el defecto, reponemos la pieza o te devolvemos el importe. Algunos productos pueden tener una garantía distinta, indicada en su ficha." },
        { titulo: "Pieza equivocada o dañada", texto: "Si la pieza no corresponde a lo que pediste o llega con daños, escríbenos en las primeras 48 horas con fotos y tu número de pedido para gestionar el cambio o la devolución." },
        { titulo: "Condiciones", texto: "El producto debe conservar su estado y su embalaje original. Los gastos de envío de la devolución dependen del caso: si el error o el defecto es nuestro, no los pagas tú." },
        { titulo: "Qué no cubre la garantía", texto: "El desgaste por uso normal, una instalación incorrecta, las modificaciones y los daños por accidente o mal uso." },
        { titulo: "Cómo reclamar", texto: "Desde «Reclamar garantía», por WhatsApp o por correo: indica tu número de pedido, qué ocurre y adjunta fotos. Revisamos el caso y te respondemos con la solución." },
        { titulo: "Reembolsos", texto: "Cuando corresponda un reembolso, se hace por el mismo medio con el que pagaste o como saldo para otra compra, según acordemos contigo." },
      ],
    },
  },
  {
    key: "politicas-privacidad",
    label: "Políticas · privacidad",
    descripcion: "El contenido de la política de privacidad.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [
      { key: "titulo", label: "Apartado", ancho: true },
      { key: "texto", label: "Texto", tipo: "parrafo", ancho: true },
    ],
    maxItems: 20,
    defecto: {
      title: "Política de privacidad",
      subtitle: "Qué datos personales guardamos, para qué los usamos y cómo pedir que los corrijamos o los borremos.",
      items: [
        { titulo: "Responsable", texto: "Impacto Automotriz S.U.R.L., con domicilio en Calle 33 No. 4008 e/ 40 y 42, Artemisa, Cuba. Para cualquier consulta sobre tus datos escríbenos a ventas@impactoautomotriz.com." },
        { titulo: "Datos que recopilamos", texto: "Nombre, teléfono, correo y dirección de entrega, que son los necesarios para preparar y entregar tu pedido, también si compras como invitado. Si creas una cuenta, guardamos además tu garaje, tu lista de deseos y tus valoraciones." },
        { titulo: "Para qué los usamos", texto: "Para gestionar tus pedidos, contactarte para confirmarlos, avisarte de su estado y atender garantías. Solo te enviamos novedades si te suscribes. No vendemos tus datos a nadie." },
        { titulo: "Con quién los compartimos", texto: "Solo con quien hace falta para entregar tu pedido (por ejemplo, el servicio de mensajería) y con los proveedores técnicos que alojan la tienda y envían los correos." },
        { titulo: "Cookies y almacenamiento", texto: "Usamos cookies y el almacenamiento del navegador que son necesarios para que la tienda funcione: tu sesión, tu idioma, el modo claro u oscuro y tu carrito. Para frenar a los bots, algunos formularios (registro, acceso, compra, reseñas y boletín) pasan una verificación de Cloudflare Turnstile, que no usa cookies de publicidad. Las cookies de analítica (Google Analytics) y los mapas de Google incrustados solo se activan si los aceptas en el aviso de cookies. Puedes cambiar tu decisión cuando quieras desde el enlace «Cookies» al pie de la página." },
        { titulo: "Cuánto tiempo los guardamos", texto: "El tiempo necesario para atender el pedido y su garantía, y el que exijan las obligaciones contables y legales." },
        { titulo: "Seguridad", texto: "Aplicamos medidas técnicas para proteger tu información. La conexión va cifrada y las contraseñas se guardan cifradas." },
        { titulo: "Tus derechos", texto: "Puedes pedir acceder a tus datos, corregirlos o eliminarlos, y darte de baja de las novedades en cualquier momento, escribiéndonos por los canales de contacto." },
      ],
    },
  },
  {
    key: "politicas-terminos",
    label: "Políticas · términos",
    descripcion: "El contenido de los términos de uso.",
    campos: [
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    camposItem: [
      { key: "titulo", label: "Apartado", ancho: true },
      { key: "texto", label: "Texto", tipo: "parrafo", ancho: true },
    ],
    maxItems: 20,
    defecto: {
      title: "Términos y condiciones",
      subtitle: "Estas condiciones regulan el uso de la tienda y la compra de productos en Impacto Automotriz.",
      items: [
        { titulo: "Quiénes somos", texto: "La tienda pertenece a Impacto Automotriz S.U.R.L., con domicilio en Calle 33 No. 4008 e/ 40 y 42, Artemisa, Cuba. Contacto: ventas@impactoautomotriz.com y WhatsApp +53 5 4099988." },
        { titulo: "Productos y precios", texto: "Los precios se muestran en USD y pueden actualizarse. El importe final, con el envío, se confirma antes de cerrar el pedido. Las imágenes son ilustrativas y pueden variar ligeramente del producto real." },
        { titulo: "Cómo se hace un pedido", texto: "Puedes comprar con una cuenta o como invitado. Al enviar el pedido recibes un número; después te contactamos para confirmar existencias, total y forma de pago. El pedido queda confirmado cuando lo validamos contigo." },
        { titulo: "Pago", texto: "Por ahora no cobramos en línea. Te indicamos cómo pagar al confirmar el pedido: transferencia bancaria, efectivo al recibir donde esté disponible o en la tienda." },
        { titulo: "Carrito y reserva", texto: "El carrito guarda los productos durante 24 horas. Un pedido sin pagar mantiene reservadas sus unidades 24 horas; pasado ese plazo se anula y vuelven a la venta, salvo los de pago contra entrega." },
        { titulo: "Cancelaciones", texto: "Podemos cancelar un pedido con datos incorrectos o sin existencias; si ya lo pagaste, te devolvemos el importe completo. Si quieres cancelarlo tú, escríbenos antes de que salga a entrega." },
        { titulo: "Compatibilidad", texto: "La compatibilidad se indica según los datos del fabricante y del proveedor. Te recomendamos confirmarla con los datos exactos de tu vehículo; si tienes dudas, te asesoramos antes de comprar." },
        { titulo: "Envíos, devoluciones y garantía", texto: "Se rigen por nuestras políticas de envíos y entrega y de devoluciones y garantía, que forman parte de estos términos." },
        { titulo: "Uso del sitio", texto: "Te comprometes a usar la tienda de forma lícita, a dar datos verdaderos y a no interferir con su funcionamiento." },
        { titulo: "Cambios", texto: "Podemos actualizar estos términos. Cada pedido se rige por la versión vigente el día en que lo hiciste." },
        { titulo: "Ley aplicable", texto: "Estos términos se rigen por la legislación vigente en la República de Cuba." },
      ],
    },
  },
  {
    key: "blog-hero",
    label: "Blog · encabezado",
    descripcion: "El encabezado de la página del blog. Mientras nadie lo edite se muestra también en inglés.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Blog · Marcas destacadas",
      title: "Marcas que sostienen tu vehículo, explicadas sin humo",
      subtitle: "Cuatro guías para decidir mejor: frenos Brembo, eléctricos y filtros Bosch, suspensión KYB y el mantenimiento conjunto de Varta y Monroe. Qué mirar, cuándo cambiar y cómo evitar imitaciones.",
    },
  },
  {
    key: "blog-guias",
    label: "Blog · encabezado de guías",
    descripcion: "El encabezado de la cuadrícula de guías. Mientras nadie lo edite se muestra también en inglés.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Entradilla", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Guías de compra",
      title: "Cuatro marcas, cuatro decisiones",
      subtitle: "Consejos de compra y mantenimiento, sin datos inventados ni promesas de rendimiento. Cada guía enlaza al catálogo filtrado por marca.",
    },
  },
  {
    key: "blog-articulos",
    label: "Blog · guías",
    descripcion: "Las guías del blog. El «Slug» es el ancla del artículo y el enlace de marca se arma con la marca; los párrafos van separados por una línea en blanco y los puntos clave por saltos de línea.",
    campos: [],
    camposItem: [
      { key: "titulo", label: "Título de la guía", ancho: true },
      { key: "texto", label: "Extracto", tipo: "parrafo", ancho: true },
      { key: "href", label: "Slug del artículo (sin espacios)", ancho: true },
      { key: "imagen", label: "Imagen de portada (URL o /media/...)", tipo: "imagen", ancho: true },
      { key: "fecha", label: "Fecha (AAAA-MM-DD)" },
      { key: "marca", label: "Marca" },
      { key: "lectura", label: "Minutos de lectura" },
      { key: "parrafos", label: "Párrafos (separados por una línea en blanco)", tipo: "parrafo", ancho: true },
      { key: "puntos", label: "Puntos clave (uno por línea)", tipo: "parrafo", ancho: true },
    ],
    maxItems: 12,
    defecto: {
      items: BLOG_ARTICLES.map((a) => ({
        titulo: a.title,
        texto: a.excerpt,
        href: a.slug,
        imagen: a.image,
        fecha: a.date,
        marca: a.brand,
        lectura: String(a.readingTime),
        parrafos: a.paragraphs.join("\n\n"),
        puntos: a.highlights.join("\n"),
      })),
    },
  },
  {
    key: "blog-boletin",
    label: "Blog · boletín",
    descripcion: "El bloque de suscripción al final del blog. Mientras nadie lo edite se muestra también en inglés.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Texto", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "Boletín técnico",
      title: "Recibe guías de compra y avisos de nuevas piezas",
      subtitle: "Una vez al mes: comparativas de marcas, señales de desgaste y novedades del catálogo. Sin spam y con baja en un clic.",
    },
  },
  {
    key: "blog-ventana",
    label: "Blog · ventana de suscripción",
    descripcion: "La ventana que invita a suscribirse al boletín. Sale una sola vez a cada visitante, a los pocos segundos de entrar; si la ocultas, no sale a nadie. Mientras nadie la edite se muestra también en inglés.",
    campos: [
      { key: "eyebrow", label: "Antetítulo", ancho: true },
      { key: "title", label: "Título", ancho: true },
      { key: "subtitle", label: "Texto", tipo: "parrafo", ancho: true },
    ],
    defecto: {
      eyebrow: "¿Primera vez por aquí?",
      title: "Ofertas y piezas nuevas antes que nadie",
      subtitle: "Suscríbete y te avisamos cuando entren repuestos nuevos o haya rebajas. Sin spam y con baja en un clic.",
    },
  },
  {
    key: "facturacion",
    label: "Prefactura · datos de la MIPYME",
    descripcion: "Estos datos salen en la prefactura de cada pedido: nombre, NIT, domicilio, cuentas, representante y firmas.",
    campos: [
      { key: "title", label: "Título del documento", ancho: true },
      { key: "subtitle", label: "Nota legal o pie de página", tipo: "parrafo", ancho: true },
    ],
    camposItem: [
      { key: "titulo", label: "Dato", ancho: true },
      { key: "texto", label: "Valor", tipo: "parrafo", ancho: true },
    ],
    maxItems: 16,
    defecto: {
      title: "PREFACTURA",
      subtitle: "Documento no fiscal. El importe queda confirmado cuando se valida el pago.",
      items: [
        { titulo: "Nombre de la MIPYME", texto: SITE.razonSocial },
        { titulo: "NIT", texto: "" },
        { titulo: "Domicilio social", texto: SITE.direccion },
        { titulo: "Cuenta bancaria CUP", texto: "" },
        { titulo: "Cuenta bancaria USD", texto: "" },
        { titulo: "Representante legal", texto: "" },
        { titulo: "Teléfonos", texto: telefono },
        { titulo: "Correo", texto: SITE.email },
        { titulo: "Emitido por", texto: SITE.razonSocial },
        { titulo: "Recibido por", texto: "Cliente" },
      ],
    },
  },
  {
    key: "carrito-config",
    label: "Carrito · caducidad",
    descripcion: "Cuánto tiempo se guardan los productos elegidos y qué aviso ve el cliente.",
    campos: [],
    camposItem: [
      { key: "titulo", label: "Concepto", ancho: true },
      { key: "texto", label: "Valor", tipo: "parrafo", ancho: true },
    ],
    maxItems: 3,
    defecto: {
      items: [
        { titulo: "Horas que se guarda el carrito", texto: "24" },
        { titulo: "Aviso al cliente", texto: "Tus productos se guardan 24 horas. Si no confirmas el pedido, el carrito se vacía y las unidades vuelven a estar disponibles." },
      ],
    },
  },
];

export const buscarSeccion = (key: string) => SECCIONES.find((s) => s.key === key);

/** Normaliza lo que llega del panel: descarta elementos vacíos y limita el número. */
export function limpiarItems(items: unknown, max = 30): Item[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((i): i is Record<string, unknown> => !!i && typeof i === "object")
    .map((i) => ({
      icono: typeof i.icono === "string" ? i.icono.slice(0, 40) : undefined,
      titulo: typeof i.titulo === "string" ? i.titulo.slice(0, 300) : undefined,
      texto: typeof i.texto === "string" ? i.texto.slice(0, 2000) : undefined,
      href: typeof i.href === "string" ? i.href.slice(0, 500) : undefined,
      imagen: typeof i.imagen === "string" && /^(\/(?!\/)|https?:\/\/)/i.test(i.imagen) ? i.imagen.slice(0, 1000) : undefined,
      fecha: typeof i.fecha === "string" ? i.fecha.slice(0, 40) : undefined,
      marca: typeof i.marca === "string" ? i.marca.slice(0, 120) : undefined,
      lectura: typeof i.lectura === "string" ? i.lectura.slice(0, 20) : undefined,
      parrafos: typeof i.parrafos === "string" ? i.parrafos.slice(0, 20000) : undefined,
      puntos: typeof i.puntos === "string" ? i.puntos.slice(0, 4000) : undefined,
    }))
    .filter((i) => i.titulo || i.texto || i.imagen || i.parrafos || i.puntos)
    .slice(0, max);
}

/** Mezcla lo guardado con el valor de fábrica, campo a campo. */
export function componer(seccion: Seccion, fila?: { eyebrow: string; title: string; subtitle: string; items: unknown; visible: boolean } | null): Bloque {
  const d = seccion.defecto;
  const items = limpiarItems(fila?.items, seccion.maxItems);
  return {
    eyebrow: fila?.eyebrow || d.eyebrow || "",
    title: fila?.title || d.title || "",
    subtitle: fila?.subtitle || d.subtitle || "",
    items: items.length ? items : (d.items ?? []),
    visible: fila ? fila.visible : true,
  };
}
