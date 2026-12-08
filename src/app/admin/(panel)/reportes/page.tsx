import { redirect } from "next/navigation";

// Los reportes se juntaron con el resumen de ventas (inicio del panel).
export default function Reportes() {
  redirect("/admin");
}
