import { redirect } from "next/navigation";

// Pedro (dic 2026): la nueva contraseña se pide en una ventana sobre la
// portada (AccesoGlobal). Esta ruta queda para los correos ya enviados.
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  redirect(token ? `/?restablecer=${encodeURIComponent(token)}` : "/?entrar=");
}
