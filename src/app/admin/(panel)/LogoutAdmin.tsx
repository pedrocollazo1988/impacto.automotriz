"use client";
import Icon from "@/components/brand/Icon";
import { usePreferences } from "@/components/site/Preferences";
export default function LogoutAdmin() {
  const { t } = usePreferences();
  return <button className="btn btn-ghost btn-sm" title={t("adm.shell.logout")} aria-label={t("adm.shell.logout")} onClick={async () => { await fetch("/api/admin/login", { method: "DELETE" }); location.href = "/admin/login"; }}><Icon name="logout" size={15} /> <span className="hidden sm:inline">{t("adm.shell.logout")}</span></button>;
}
