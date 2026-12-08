import type { MetadataRoute } from "next";
import { SITE_URL as site } from "@/lib/seo";

const PRIVADO = ["/admin", "/api", "/cuenta", "/checkout", "/carrito", "/pedido", "/comparar"];

// Rastreadores de asistentes de IA. Se permiten a propósito: el objetivo es que
// ChatGPT, Claude, Perplexity y Gemini lean el catálogo y citen precios y
// compatibilidad correctos. Dejarlos pasar no cuesta ventas y sí da citas.
const IA = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "PerplexityBot", "Google-Extended", "Applebot-Extended", "CCBot"];

export default function robots(): MetadataRoute.Robots {
  // Sitio de vista previa (SITE_PREVIEW=1): que ningún buscador lo indexe.
  if (process.env.SITE_PREVIEW === "1") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVADO },
      { userAgent: IA, allow: "/", disallow: PRIVADO },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
