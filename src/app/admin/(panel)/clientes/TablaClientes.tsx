"use client";
import { useMemo } from "react";
import Link from "next/link";
import Icon from "@/components/brand/Icon";
import { Badge } from "@/components/admin/ui";
import DataTable, { fechaHora, usd, type Columna, type Filtro } from "@/components/admin/DataTable";
import { useAdmT } from "@/components/admin/useAdmT";

export type FilaCliente = {
  id: string; name: string; email: string; phone: string; verified: boolean; google: boolean;
  orders: number; reviews: number; garage: number; spent: number; last: string | null; since: string; province: string;
};

export default function TablaClientes({ filas, consulta }: { filas: FilaCliente[]; consulta: string }) {
  const { tx } = useAdmT();
  const columnas = useMemo<Columna<FilaCliente>[]>(() => [
    {
      key: "name", label: tx("cli.col.name"), value: (r) => r.name,
      render: (r) => (
        <span className="flex flex-col leading-tight">
          <span className="font-medium">{r.name}{r.google && <span className="ml-1.5 text-[10px] font-semibold text-slate-400">{tx("cli.google")}</span>}</span>
          <span className="text-xs text-slate-500">{r.email || r.phone}</span>
        </span>
      ),
    },
    { key: "email", label: tx("cli.col.email"), value: (r) => r.email, hidden: true },
    { key: "phone", label: tx("cli.col.phone"), value: (r) => r.phone, className: "whitespace-nowrap text-slate-600" },
    { key: "province", label: tx("cli.col.province"), value: (r) => r.province, className: "text-slate-600" },
    { key: "verified", label: tx("cli.col.verified"), value: (r) => r.verified, exportValue: (r) => (r.verified ? tx("cli.yes") : tx("cli.no")), render: (r) => <Badge tone={r.verified ? "ok" : "mute"}>{r.verified ? tx("cli.yes") : tx("cli.no")}</Badge>, searchable: false },
    { key: "orders", label: tx("cli.col.orders"), value: (r) => r.orders, numeric: true, format: "0" },
    { key: "spent", label: tx("cli.col.spent"), value: (r) => r.spent, render: (r) => <b className="text-navy">{usd(r.spent)}</b>, numeric: true },
    { key: "last", label: tx("cli.col.last"), value: (r) => (r.last ? new Date(r.last) : null), exportValue: (r) => (r.last ? fechaHora(r.last) : ""), render: (r) => (r.last ? <span className="whitespace-nowrap text-slate-500">{fechaHora(r.last)}</span> : <span className="text-slate-400">—</span>), searchable: false },
    { key: "reviews", label: tx("cli.col.reviews"), value: (r) => r.reviews, numeric: true, format: "0", hidden: true },
    { key: "garage", label: tx("cli.col.garage"), value: (r) => r.garage, numeric: true, format: "0", hidden: true },
    { key: "since", label: tx("cli.col.since"), value: (r) => new Date(r.since), exportValue: (r) => fechaHora(r.since), render: (r) => <span className="whitespace-nowrap text-slate-500">{new Date(r.since).toLocaleDateString("es-ES")}</span>, searchable: false },
  ], [tx]);
  const filtros = useMemo<Filtro<FilaCliente>[]>(() => [
    { key: "orders", label: tx("cli.filter.orders"), get: (r) => (r.orders ? "1" : "0"), options: [{ value: "1", label: tx("cli.withOrders") }, { value: "0", label: tx("cli.withoutOrders") }] },
    { key: "verified", label: tx("cli.col.verified"), get: (r) => (r.verified ? "1" : "0"), options: [{ value: "1", label: tx("cli.yes") }, { value: "0", label: tx("cli.no") }] },
  ], [tx]);
  return (
    <DataTable
      rows={filas}
      columns={columnas}
      rowKey={(r) => r.id}
      filters={filtros}
      dateOf={(r) => r.since}
      initialSort={{ key: "spent", dir: "desc" }}
      initialQuery={consulta}
      exportName={tx("cli.title")}
      caption={tx("cli.title")}
      actions={(r) => r.orders ? (
        <Link className="btn btn-quiet btn-xs" href={`/admin/pedidos?q=${encodeURIComponent(r.email || r.phone || r.name)}`}><Icon name="box" size={12} /> {tx("cli.seeOrders")}</Link>
      ) : null}
    />
  );
}
