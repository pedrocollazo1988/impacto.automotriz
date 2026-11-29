import crypto from "node:crypto";
import { cookies } from "next/headers";
import { destinoSeguro } from "@/lib/google";

// Inicio de sesión con Google (OAuth 2.0, flujo de código). Requiere GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET.
export async function GET(req: Request) {
  if (!process.env.GOOGLE_CLIENT_ID) return new Response("Not found", { status: 404 });
  const state = crypto.randomBytes(24).toString("hex");
  const jar = await cookies();
  const opciones = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 } as const;
  jar.set("g_state", state, opciones);
  // Se recuerda a dónde iba el visitante (el checkout, normalmente) para no perderlo al volver.
  const destino = destinoSeguro(new URL(req.url).searchParams.get("next"));
  if (destino) jar.set("g_next", destino, opciones); else jar.delete("g_next");
  const q = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: `${process.env.PUBLIC_URL}/api/account/google/callback`, response_type: "code", scope: "openid email profile", state, prompt: "select_account" });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`, 302);
}
