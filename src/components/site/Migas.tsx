import Link from "next/link";
import Icon from "@/components/brand/Icon";
import { getT } from "@/lib/i18n";

/** Migas de pan de las páginas internas (estilo tienda clásica): Inicio › página. */
export default async function Migas({ actual }: { actual: string }) {
  const { t } = await getT();
  return (
    <nav aria-label={t("nav.breadcrumb")} className="migas">
      <Link href="/" className="hover:text-navy">{t("nav.home")}</Link>
      <Icon name="chevronRight" size={12} />
      <span aria-current="page" className="text-slate-700">{actual}</span>
    </nav>
  );
}
