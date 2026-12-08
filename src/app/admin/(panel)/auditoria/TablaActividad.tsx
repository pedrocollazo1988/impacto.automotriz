"use client";
import { useMemo } from "react";
import DataTable, { fechaHora, type Columna, type Filtro } from "@/components/admin/DataTable";
import { usePreferences } from "@/components/site/Preferences";

type Fila = { id: number; createdAt: string; staffName: string; action: string; detail: string };
const unicos = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")).map((v) => ({ value: v, label: v }));

export default function TablaActividad({ filas }: { filas: Fila[] }) {
  const { t } = usePreferences();
  const columnas = useMemo<Columna<Fila>[]>(() => [
    { key: "date", label: t("adm.actividad.date"), value: (l) => new Date(l.createdAt), exportValue: (l) => fechaHora(l.createdAt), render: (l) => <span className="whitespace-nowrap text-slate-500">{fechaHora(l.createdAt)}</span> },
    { key: "user", label: t("adm.actividad.user"), value: (l) => l.staffName, className: "font-medium" },
    { key: "action", label: t("adm.actividad.action"), value: (l) => l.action, className: "font-mono text-xs text-slate-600" },
    { key: "detail", label: t("adm.actividad.detail"), value: (l) => l.detail, className: "text-slate-500" },
  ], [t]);
  // Las acciones se agrupan por su primera parte («pedido», «producto»…).
  const filtros = useMemo<Filtro<Fila>[]>(() => [
    { key: "user", label: t("adm.actividad.user"), get: (l) => l.staffName, options: unicos(filas.map((l) => l.staffName)) },
    { key: "action", label: t("adm.actividad.action"), get: (l) => l.action.split(".")[0], options: unicos(filas.map((l) => l.action.split(".")[0])) },
  ], [filas, t]);
  return <DataTable rows={filas} columns={columnas} rowKey={(l) => l.id} filters={filtros} dateOf={(l) => l.createdAt} initialSort={{ key: "date", dir: "desc" }} exportName={t("adm.actividad.title")} />;
}
