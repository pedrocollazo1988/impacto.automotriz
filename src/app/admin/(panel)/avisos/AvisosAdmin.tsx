"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/brand/Icon";
import { Badge } from "@/components/admin/ui";
import DataTable, { fechaHora, type Columna, type Filtro } from "@/components/admin/DataTable";
import { useAdmT } from "@/components/admin/useAdmT";
import { pedir } from "@/components/admin/pedir";

type Fila = { id: number; email: string; lang: string; createdAt: string; notifiedAt: string | null; productId: number | null; product: string; sku: string; stock: number; active: boolean };

export default function AvisosAdmin({ filas }: { filas: Fila[] }) {
  const { tx } = useAdmT();
  const router = useRouter();
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quitados, setQuitados] = useState<Set<number>>(new Set());
  const base = useMemo(() => filas.filter((f) => !quitados.has(f.id)), [filas, quitados]);

  async function quitar(r: Fila) {
    setOcupado(r.id);
    setError(null);
    try {
      await pedir(`/api/admin/stock-alerts?id=${r.id}`, "DELETE");
      setQuitados((s) => new Set(s).add(r.id));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(null);
    }
  }

  const columnas = useMemo<Columna<Fila>[]>(() => [
    { key: "product", label: tx("avi.col.product"), value: (r) => r.product, className: "font-medium", render: (r) => (r.productId ? <Link className="hover:underline" href={`/admin/productos/${r.productId}`}>{r.product}</Link> : r.product) },
    { key: "sku", label: tx("avi.col.sku"), value: (r) => r.sku, className: "font-mono text-xs" },
    { key: "stock", label: tx("avi.col.stock"), value: (r) => r.stock, numeric: true, format: "0" },
    { key: "email", label: tx("avi.col.email"), value: (r) => r.email },
    { key: "lang", label: tx("sus.col.lang"), value: (r) => r.lang.toUpperCase(), align: "center" },
    { key: "date", label: tx("avi.col.date"), value: (r) => new Date(r.createdAt), exportValue: (r) => fechaHora(r.createdAt), render: (r) => <span className="whitespace-nowrap text-slate-500">{new Date(r.createdAt).toLocaleDateString("es-ES")}</span> },
    {
      key: "state", label: tx("avi.col.state"), value: (r) => (r.notifiedAt ? 1 : 0), exportValue: (r) => (r.notifiedAt ? `${tx("avi.sent")} ${fechaHora(r.notifiedAt)}` : tx("avi.waiting")),
      render: (r) => (r.notifiedAt ? <Badge tone="ok">{tx("avi.sent")}</Badge> : <Badge tone="warn">{tx("avi.waiting")}</Badge>), searchable: false,
    },
  ], [tx]);

  const filtros = useMemo<Filtro<Fila>[]>(() => [
    { key: "state", label: tx("avi.col.state"), get: (r) => (r.notifiedAt ? "sent" : "wait"), options: [{ value: "wait", label: tx("avi.waiting") }, { value: "sent", label: tx("avi.sent") }] },
  ], [tx]);

  return (
    <>
      <p className="m-3 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600"><Icon name="info" size={16} className="mt-0.5 flex-none" /> {tx("avi.how")}</p>
      {error && <p role="alert" className="m-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <DataTable
        rows={base}
        columns={columnas}
        rowKey={(r) => r.id}
        filters={filtros}
        dateOf={(r) => r.createdAt}
        initialSort={{ key: "date", dir: "desc" }}
        exportName={tx("avi.title")}
        caption={tx("avi.title")}
        emptyTitle={filas.length ? undefined : tx("avi.empty")}
        actions={(r) => (
          <button type="button" className="btn btn-ghost btn-xs" disabled={ocupado === r.id} onClick={() => quitar(r)} aria-label={`${tx("avi.remove")} ${r.email}`}>
            <Icon name={ocupado === r.id ? "spinner" : "trash"} size={12} className={ocupado === r.id ? "animate-spin" : ""} /> {tx("avi.remove")}
          </button>
        )}
      />
    </>
  );
}
