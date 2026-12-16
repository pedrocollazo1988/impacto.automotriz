import type { ReactNode } from "react";
import TextosSeccion from "@/components/site/TextosSeccion";

// Textos de esta sección que no viajan en el HTML del resto de la tienda.
export default function Layout({ children }: { children: ReactNode }) {
  return <TextosSeccion seccion="garantia">{children}</TextosSeccion>;
}
