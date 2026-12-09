import { NextResponse, type NextRequest } from "next/server";

// Un agente de IA que pide la portada con «Accept: text/markdown» recibe el
// resumen de la tienda (el mismo texto de /llms.txt) en vez de ~450 KB de HTML.
// Los navegadores nunca piden markdown, así que a ellos no les cambia nada.
export function middleware(req: NextRequest) {
  const markdown = /text\/markdown/i.test(req.headers.get("accept") ?? "");
  const res = markdown ? NextResponse.rewrite(new URL("/llms.txt", req.url)) : NextResponse.next();
  // Que ninguna caché sirva una versión a quien pidió la otra.
  res.headers.set("Vary", "Accept");
  return res;
}

export const config = { matcher: ["/"] };
