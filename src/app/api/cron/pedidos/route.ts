import { anularPedidosVencidos } from "@/lib/pedidos-vencidos";
import { comprobarPendientes } from "@/lib/cripto-server";

// Anula los pedidos sin pagar pasadas las horas del carrito y devuelve sus
// unidades. Llamar cada hora (cron de hPanel); la tienda además lo revisa de paso.
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`)
    return new Response("Unauthorized", { status: 401 });
  // Primero los pagos en USDT/USDC que hayan llegado, para no anular pedidos ya pagados.
  const cripto = await comprobarPendientes().catch(() => null);
  return Response.json({ ...(await anularPedidosVencidos()), cripto });
}
