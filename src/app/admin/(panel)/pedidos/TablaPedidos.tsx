"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import Icon from "@/components/brand/Icon";
import { Badge, Modal } from "@/components/admin/ui";
import DataTable, { fechaHora, usd, type Columna, type Filtro } from "@/components/admin/DataTable";
import { useAdmT } from "@/components/admin/useAdmT";
import { usePreferences } from "@/components/site/Preferences";
import OrderActions from "../OrderActions";

export type FilaPedido = {
  id: string;
  number: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerId: string | null;
  items: { id: number; name: string; qty: number; unitUsd: number }[];
  units: number;
  subtotalUsd: number;
  discountUsd: number;
  shippingUsd: number;
  totalUsd: number;
  payment: string;
  paid: boolean;
  cripto: { red: string; token: string; direccion: string; importe: string; recibido: string | null; estado: string; explorador: string | null } | null;
  status: string;
  coupon: string | null;
  delivery: {
    method: string; kind: string; province: string; municipality: string; address: string | null;
    recipient: string; phone: string; status: string;
  } | null;
};

export const TONO_ESTADO: Record<string, "ok" | "warn" | "info" | "danger" | "mute"> = {
  PENDING_PAYMENT: "warn", PAID: "ok", PREPARING: "info", SHIPPED: "info", DELIVERED: "ok", CANCELED: "danger",
};
export const ESTADOS = ["PENDING_PAYMENT", "PAID", "PREPARING", "SHIPPED", "DELIVERED", "CANCELED"];

const unicos = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));

export default function TablaPedidos({ filas, puedeQuitar, consulta, inicial }: { filas: FilaPedido[]; puedeQuitar: boolean; consulta: string; inicial?: Record<string, string> }) {
  const { tx } = useAdmT();
  const { t } = usePreferences();
  // Se guarda el id, no la fila: tras una acción, router.refresh() trae los
  // datos nuevos y el detalle abierto se actualiza solo.
  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  const abierto = abiertoId ? filas.find((f) => f.id === abiertoId) ?? null : null;
  const estado = (s: string) => t(`ord.st.${s}`);

  const columnas = useMemo<Columna<FilaPedido>[]>(() => [
    { key: "number", label: tx("ped.col.number"), value: (r) => r.number, render: (r) => <span className="whitespace-nowrap font-mono text-xs font-semibold text-navy">#{r.number}</span>, align: "left" },
    { key: "date", label: tx("ped.col.date"), value: (r) => new Date(r.createdAt), render: (r) => <span className="whitespace-nowrap text-slate-500">{fechaHora(r.createdAt)}</span>, exportValue: (r) => fechaHora(r.createdAt) },
    {
      key: "customer", label: tx("ped.col.customer"), value: (r) => r.customerName,
      render: (r) => (
        <span className="flex flex-col leading-tight">
          <span className="whitespace-nowrap font-medium">{r.customerName}</span>
          <span className="text-xs text-slate-500">{r.customerPhone}</span>
        </span>
      ),
    },
    { key: "phone", label: tx("ped.col.phone"), value: (r) => r.customerPhone, hidden: true, sortable: false },
    { key: "email", label: tx("ped.col.email"), value: (r) => r.customerEmail, hidden: true, sortable: false },
    { key: "items", label: tx("ped.col.items"), value: (r) => r.units, numeric: true, format: "0", exportValue: (r) => r.items.map((i) => `${i.qty}× ${i.name}`).join("; "), render: (r) => <span title={r.items.map((i) => `${i.qty}× ${i.name}`).join("\n")}>{r.units}</span> },
    { key: "products", label: tx("ped.products"), value: (r) => r.items.map((i) => i.name).join(" "), hidden: true, exportable: false, sortable: false },
    { key: "subtotal", label: tx("ped.col.subtotal"), value: (r) => r.subtotalUsd, hidden: true, numeric: true },
    { key: "discount", label: tx("ped.col.discount"), value: (r) => r.discountUsd, hidden: true, numeric: true },
    { key: "shipping", label: tx("ped.col.shipping"), value: (r) => r.shippingUsd, hidden: true, numeric: true },
    { key: "total", label: tx("ped.col.total"), value: (r) => r.totalUsd, render: (r) => <b className="text-navy">{usd(r.totalUsd)}</b>, numeric: true },
    { key: "payment", label: tx("ped.col.payment"), value: (r) => r.payment, className: "whitespace-nowrap text-slate-600" },
    { key: "paid", label: tx("ped.col.paid"), value: (r) => r.paid, exportValue: (r) => (r.paid ? tx("ped.paid") : tx("ped.unpaid")), render: (r) => <Badge tone={r.paid ? "ok" : "warn"}>{r.paid ? tx("ped.paid") : tx("ped.unpaid")}</Badge> },
    { key: "status", label: tx("ped.col.status"), value: (r) => ESTADOS.indexOf(r.status), exportValue: (r) => estado(r.status), render: (r) => <Badge tone={TONO_ESTADO[r.status] ?? "mute"}>{estado(r.status)}</Badge>, searchable: false },
    { key: "delivery", label: tx("ped.col.delivery"), value: (r) => r.delivery?.method ?? tx("ped.pickup"), render: (r) => (
      <span className="flex flex-col leading-tight text-slate-600"><span>{r.delivery?.method ?? tx("ped.pickup")}</span>{r.delivery?.province && <span className="text-xs text-slate-400">{r.delivery.province}</span>}</span>
    ) },
    { key: "province", label: tx("ped.col.province"), value: (r) => r.delivery?.province ?? "", hidden: true },
    { key: "coupon", label: tx("ped.col.coupon"), value: (r) => r.coupon ?? "", hidden: true },
  ], [tx, t]); // eslint-disable-line react-hooks/exhaustive-deps


  const filtros = useMemo<Filtro<FilaPedido>[]>(() => [
    { key: "status", label: tx("ped.filter.status"), get: (r) => r.status, options: ESTADOS.map((s) => ({ value: s, label: estado(s) })) },
    { key: "paid", label: tx("ped.filter.paid"), get: (r) => (r.paid ? "1" : "0"), options: [{ value: "1", label: tx("ped.paid") }, { value: "0", label: tx("ped.unpaid") }] },
    { key: "payment", label: tx("ped.filter.payment"), get: (r) => r.payment, options: unicos(filas.map((f) => f.payment)).map((v) => ({ value: v, label: v })) },
    { key: "delivery", label: tx("ped.filter.delivery"), get: (r) => r.delivery?.method ?? tx("ped.pickup"), options: unicos(filas.map((f) => f.delivery?.method ?? tx("ped.pickup"))).map((v) => ({ value: v, label: v })) },
  ], [filas, tx, t]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <DataTable
        rows={filas}
        columns={columnas}
        rowKey={(r) => r.id}
        filters={filtros}
        dateOf={(r) => r.createdAt}
        initialSort={{ key: "date", dir: "desc" }}
        initialQuery={consulta}
        initialFilters={inicial}
        exportName={tx("ped.title")}
        caption={tx("ped.title")}
        rowClassName={(r) => (r.status === "CANCELED" ? "opacity-60" : "")}
        actions={(r) => (
          <div className="flex justify-end gap-1">
            <button type="button" className="btn btn-quiet btn-xs" onClick={() => setAbiertoId(r.id)}><Icon name="edit" size={12} /> {tx("ped.manage")}</button>
            <a href={`/admin/pedidos/${r.id}/prefactura`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-xs">{tx("ped.invoice")}</a>
          </div>
        )}
      />

      <Modal open={!!abierto} size="lg" title={abierto ? tx("ped.detail", { n: abierto.number }) : ""} onClose={() => setAbiertoId(null)}>
        {abierto && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={abierto.paid ? "ok" : "warn"}>{abierto.paid ? tx("ped.paid") : tx("ped.unpaid")}</Badge>
              <Badge tone={TONO_ESTADO[abierto.status] ?? "mute"}>{estado(abierto.status)}</Badge>
              <span className="text-slate-500">{fechaHora(abierto.createdAt)} · {abierto.payment}</span>
            </div>
            {abierto.cripto && (
              <div className={`rounded-xl border p-3 ${abierto.cripto.estado === "LATE" ? "border-amber-300 bg-amber-50" : "border-slate-200"}`}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{tx("ped.cripto.title")} · {abierto.cripto.token} {abierto.cripto.red}</p>
                <p>{tx(abierto.cripto.estado === "CONFIRMED" ? "ped.cripto.confirmed" : abierto.cripto.estado === "LATE" ? "ped.cripto.late" : "ped.cripto.pending")}</p>
                <p className="text-slate-500">{tx("ped.cripto.expected")}: <b>{abierto.cripto.importe}</b>{abierto.cripto.recibido ? ` · ${tx("ped.cripto.received")}: ${abierto.cripto.recibido}` : ""}</p>
                <p className="break-all text-xs text-slate-500">{tx("ped.cripto.wallet")}: {abierto.cripto.direccion}</p>
                {abierto.cripto.explorador && <a href={abierto.cripto.explorador} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[color:var(--color-action)] hover:underline">{tx("ped.cripto.tx")}</a>}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{tx("ped.col.customer")}</p>
                <p className="font-medium">{abierto.customerName}</p>
                <p className="text-slate-500">{abierto.customerPhone} · {abierto.customerEmail}</p>
                {abierto.customerId && (
                  <Link href={`/admin/clientes?q=${encodeURIComponent(abierto.customerEmail || abierto.customerName)}`} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[color:var(--color-action)] hover:underline">
                    <Icon name="user" size={12} /> {tx("ped.customerLink")}
                  </Link>
                )}
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{tx("ped.deliveryInfo")}</p>
                {abierto.delivery ? (
                  <>
                    <p className="font-medium">{abierto.delivery.method}</p>
                    <p className="text-slate-500">{[abierto.delivery.address, abierto.delivery.municipality, abierto.delivery.province].filter(Boolean).join(", ")}</p>
                    <p className="text-slate-500">{tx("ped.recipient")}: {abierto.delivery.recipient} · {abierto.delivery.phone}</p>
                  </>
                ) : <p className="text-slate-500">{tx("ped.noDelivery")}</p>}
              </div>
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{tx("ped.products")}</p>
              <table className="adm-table">
                <tbody>
                  {abierto.items.map((i) => (
                    <tr key={i.id}><td>{i.qty}× {i.name}</td><td className="text-right tabular-nums">{usd(i.unitUsd * i.qty)}</td></tr>
                  ))}
                  {abierto.discountUsd > 0 && <tr><td className="text-slate-500">{tx("ped.col.discount")}{abierto.coupon ? ` (${abierto.coupon})` : ""}</td><td className="text-right tabular-nums">−{usd(abierto.discountUsd)}</td></tr>}
                  {abierto.shippingUsd > 0 && <tr><td className="text-slate-500">{tx("ped.col.shipping")}</td><td className="text-right tabular-nums">{usd(abierto.shippingUsd)}</td></tr>}
                  <tr><td className="font-semibold">{tx("ped.col.total")}</td><td className="text-right font-bold tabular-nums text-navy">{usd(abierto.totalUsd)}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="flex flex-wrap gap-2">
                <a href={`/admin/pedidos/${abierto.id}/prefactura`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><Icon name="download" size={13} /> {tx("ped.invoice")}</a>
                <Link href="/admin/ajustes" className="btn btn-quiet btn-sm"><Icon name="edit" size={13} /> {tx("ped.invoiceData")}</Link>
              </div>
            </div>
            {abierto.status === "CANCELED" || abierto.status === "DELIVERED" ? (
              <p className="text-xs text-slate-500">{tx("ped.finished")}</p>
            ) : (
              <OrderActions id={abierto.id} paid={abierto.paid} status={abierto.status} items={abierto.items} puedeQuitar={puedeQuitar} />
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
