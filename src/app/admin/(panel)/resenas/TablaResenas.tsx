"use client";
import { useMemo } from "react";
import Link from "next/link";
import { Badge } from "@/components/admin/ui";
import DataTable, { fechaHora, type Columna, type Filtro } from "@/components/admin/DataTable";
import { useAdmT } from "@/components/admin/useAdmT";
import ReviewToggle from "./ReviewToggle";

type Fila = { id: number; createdAt: string; productId: number; product: string; customer: string; email: string; rating: number; comment: string; visible: boolean };

export default function TablaResenas({ filas, exportName }: { filas: Fila[]; exportName: string }) {
  const { tx } = useAdmT();
  const columnas = useMemo<Columna<Fila>[]>(() => [
    { key: "date", label: tx("res.col.date"), value: (r) => new Date(r.createdAt), exportValue: (r) => fechaHora(r.createdAt), render: (r) => <span className="whitespace-nowrap text-slate-500">{new Date(r.createdAt).toLocaleDateString("es-ES")}</span> },
    { key: "product", label: tx("res.col.product"), value: (r) => r.product, render: (r) => <Link href={`/admin/productos/${r.productId}`} className="font-medium hover:underline">{r.product}</Link> },
    { key: "customer", label: tx("res.col.customer"), value: (r) => r.customer, render: (r) => <Link href={`/admin/clientes?q=${encodeURIComponent(r.email || r.customer)}`} className="hover:underline">{r.customer}</Link> },
    { key: "rating", label: tx("res.col.rating"), value: (r) => r.rating, numeric: true, format: "0", render: (r) => <span className="whitespace-nowrap"><span className="text-amber-700">{"★".repeat(r.rating)}</span><span className="text-slate-300">{"★".repeat(5 - r.rating)}</span></span> },
    { key: "comment", label: tx("res.col.comment"), value: (r) => r.comment, className: "max-w-md text-slate-600", sortable: false },
    { key: "visible", label: tx("res.col.visible"), value: (r) => r.visible, exportValue: (r) => (r.visible ? tx("res.visible") : tx("res.hidden")), render: (r) => <Badge tone={r.visible ? "ok" : "mute"}>{r.visible ? tx("res.visible") : tx("res.hidden")}</Badge>, searchable: false },
  ], [tx]);
  const filtros = useMemo<Filtro<Fila>[]>(() => [
    { key: "visible", label: tx("res.col.visible"), get: (r) => (r.visible ? "1" : "0"), options: [{ value: "1", label: tx("res.visible") }, { value: "0", label: tx("res.hidden") }] },
    { key: "rating", label: tx("res.col.rating"), get: (r) => String(r.rating), options: [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: "★".repeat(n) })) },
  ], [tx]);
  return (
    <DataTable rows={filas} columns={columnas} rowKey={(r) => r.id} filters={filtros} dateOf={(r) => r.createdAt} initialSort={{ key: "date", dir: "desc" }}
      exportName={exportName} rowClassName={(r) => (r.visible ? "" : "opacity-60")} actions={(r) => <ReviewToggle id={r.id} visible={r.visible} />} />
  );
}
