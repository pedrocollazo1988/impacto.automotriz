import { SITE_URL as site } from "@/lib/seo";

// robots.txt escrito a mano: el robots.ts de Next no admite la línea
// Content-Signal, que es donde se dice para qué se puede usar el contenido.
export const dynamic = "force-dynamic";

const PRIVADO = ["/admin", "/api", "/cuenta", "/checkout", "/carrito", "/pedido", "/comparar"];

// Rastreadores de asistentes de IA. Se permiten a propósito: el objetivo es que
// ChatGPT, Claude, Perplexity y Gemini lean el catálogo y citen precios y
// compatibilidad correctos. Dejarlos pasar no cuesta ventas y sí da citas.
const IA = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "PerplexityBot", "Google-Extended", "Applebot-Extended", "CCBot"];

// search: aparecer en buscadores. ai-input: que un asistente lea la página
// para responder. ai-train: que entre en el entrenamiento de modelos. Las tres
// en «yes», en línea con dejar pasar a GPTBot y CCBot arriba.
const SENALES = "Content-Signal: search=yes, ai-input=yes, ai-train=yes";

export function GET() {
  const grupo = (agentes: string[]) => [
    ...agentes.map((a) => `User-agent: ${a}`),
    SENALES,
    "Allow: /",
    ...PRIVADO.map((p) => `Disallow: ${p}`),
  ].join("\n");

  // Sitio de vista previa (SITE_PREVIEW=1): que ningún buscador lo indexe. El
  // mapa del sitio se declara igual, para que las herramientas de revisión lo
  // encuentren; con «Disallow: /» no cambia nada para los buscadores.
  const cuerpo = process.env.SITE_PREVIEW === "1"
    ? ["User-agent: *", SENALES, "Disallow: /"].join("\n")
    : [grupo(["*"]), grupo(IA), `Host: ${site}`].join("\n\n");

  return new Response(`${cuerpo}\n\nSitemap: ${site}/sitemap.xml\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
