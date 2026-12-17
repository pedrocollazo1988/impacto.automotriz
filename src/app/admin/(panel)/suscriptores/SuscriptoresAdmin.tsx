"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/brand/Icon";
import { Badge, Field, Modal } from "@/components/admin/ui";
import DataTable, { fechaHora, type Columna, type Filtro } from "@/components/admin/DataTable";
import { useAdmT } from "@/components/admin/useAdmT";
import { pedir } from "@/components/admin/pedir";

type Fila = { id: number; email: string; name: string; province: string; status: string; lang: string; source: string; createdAt: string; consentAt: string; tags: string };
const ESTADOS = ["ACTIVE", "PENDING", "UNSUBSCRIBED", "BOUNCED"] as const;
const TONO: Record<string, "ok" | "warn" | "mute" | "danger"> = { ACTIVE: "ok", PENDING: "warn", UNSUBSCRIBED: "mute", BOUNCED: "danger" };

export default function SuscriptoresAdmin({ filas, provincias }: { filas: Fila[]; provincias: { id: number; name: string }[] }) {
  const { tx } = useAdmT();
  const router = useRouter();
  const estado = (s: string) => tx(`sus.st.${s}` as "sus.st.ACTIVE");
  const [alta, setAlta] = useState(false);
  const [aBorrar, setABorrar] = useState<Fila | null>(null);
  const [f, setF] = useState({ email: "", name: "", provinceId: "", lang: "es", consiente: false });
  const [ocupado, setOcupado] = useState<number | "alta" | "borrar" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ejecutar(clave: number | "alta" | "borrar", fn: () => Promise<unknown>, alTerminar?: () => void) {
    setOcupado(clave);
    setError(null);
    try { await fn(); alTerminar?.(); router.refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setOcupado(null); }
  }

  const columnas = useMemo<Columna<Fila>[]>(() => [
    { key: "email", label: tx("sus.col.email"), value: (r) => r.email, className: "font-medium" },
    { key: "name", label: tx("sus.col.name"), value: (r) => r.name },
    { key: "province", label: tx("sus.col.province"), value: (r) => r.province, className: "text-slate-500" },
    { key: "status", label: tx("sus.col.status"), value: (r) => r.status, exportValue: (r) => estado(r.status), render: (r) => <Badge tone={TONO[r.status] ?? "mute"}>{estado(r.status)}</Badge>, searchable: false },
    { key: "lang", label: tx("sus.col.lang"), value: (r) => r.lang.toUpperCase(), align: "center" },
    { key: "source", label: tx("sus.col.source"), value: (r) => r.source, className: "text-slate-500" },
    { key: "tags", label: tx("sus.col.tags"), value: (r) => r.tags, hidden: true },
    { key: "date", label: tx("sus.col.date"), value: (r) => new Date(r.createdAt), exportValue: (r) => fechaHora(r.createdAt), render: (r) => <span className="whitespace-nowrap text-slate-500">{new Date(r.createdAt).toLocaleDateString("es-ES")}</span> },
    { key: "consent", label: tx("sus.col.consent"), value: (r) => new Date(r.consentAt), exportValue: (r) => fechaHora(r.consentAt), hidden: true },
  ], [tx]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtros = useMemo<Filtro<Fila>[]>(() => [
    { key: "status", label: tx("sus.col.status"), get: (r) => r.status, options: ESTADOS.map((s) => ({ value: s, label: estado(s) })) },
    { key: "lang", label: tx("sus.col.lang"), get: (r) => r.lang, options: [{ value: "es", label: "Español" }, { value: "en", label: "English" }] },
  ], [tx]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {error && !alta && !aBorrar && <p role="alert" className="m-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <DataTable
        rows={filas}
        columns={columnas}
        rowKey={(r) => r.id}
        filters={filtros}
        dateOf={(r) => r.createdAt}
        initialSort={{ key: "date", dir: "desc" }}
        exportName={tx("sus.title")}
        caption={tx("sus.title")}
        emptyTitle={filas.length ? undefined : tx("sus.empty")}
        rowClassName={(r) => (r.status === "ACTIVE" || r.status === "PENDING" ? "" : "opacity-60")}
        toolbar={<button type="button" className="btn btn-primary btn-sm" onClick={() => { setError(null); setF({ email: "", name: "", provinceId: "", lang: "es", consiente: false }); setAlta(true); }}><Icon name="plus" size={14} /> {tx("sus.new")}</button>}
        actions={(r) => (
          <div className="flex justify-end gap-1">
            {r.status === "ACTIVE" || r.status === "PENDING" ? (
              <button type="button" className="btn btn-ghost btn-xs" disabled={ocupado === r.id} onClick={() => ejecutar(r.id, () => pedir("/api/admin/subscribers", "PATCH", { id: r.id, status: "UNSUBSCRIBED" }))}>{tx("sus.unsubscribe")}</button>
            ) : (
              <button type="button" className="btn btn-quiet btn-xs" disabled={ocupado === r.id} onClick={() => ejecutar(r.id, () => pedir("/api/admin/subscribers", "PATCH", { id: r.id, status: "ACTIVE" }))}>{tx("sus.reactivate")}</button>
            )}
            <button type="button" className="btn btn-danger btn-xs" onClick={() => { setError(null); setABorrar(r); }} aria-label={`${tx("sus.delete")} ${r.email}`}><Icon name="trash" size={12} /></button>
          </div>
        )}
      />

      <Modal open={alta} title={tx("sus.new")} onClose={() => (ocupado ? null : setAlta(false))} size="md">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); ejecutar("alta", () => pedir("/api/admin/subscribers", "POST", { email: f.email, name: f.name || null, provinceId: f.provinceId ? Number(f.provinceId) : null, lang: f.lang, consiente: f.consiente }), () => setAlta(false)); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={tx("sus.col.email")}><input className="input" type="email" required maxLength={160} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoFocus /></Field>
            <Field label={tx("sus.col.name")}><input className="input" maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label={tx("sus.col.province")}>
              <select className="input" value={f.provinceId} onChange={(e) => setF({ ...f, provinceId: e.target.value })}>
                <option value="">—</option>
                {provincias.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label={tx("sus.col.lang")}>
              <select className="input" value={f.lang} onChange={(e) => setF({ ...f, lang: e.target.value })}>
                <option value="es">Español</option>
                <option value="en">English</option>
              </select>
            </Field>
          </div>
          <label className="flex items-start gap-2 text-sm text-slate-600">
            <input type="checkbox" className="mt-1" required checked={f.consiente} onChange={(e) => setF({ ...f, consiente: e.target.checked })} />
            {tx("sus.consent")}
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAlta(false)} disabled={!!ocupado}>{tx("com.cancel")}</button>
            <button className="btn btn-primary btn-sm" disabled={!!ocupado || !f.consiente}>{ocupado === "alta" ? tx("com.saving") : tx("com.save")}</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!aBorrar} title={tx("sus.delete")} onClose={() => (ocupado ? null : setABorrar(null))}>
        <p className="text-sm text-slate-600">{tx("sus.deleteLead", { email: aBorrar?.email ?? "" })}</p>
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setABorrar(null)} disabled={!!ocupado}>{tx("com.cancel")}</button>
          <button type="button" className="btn btn-danger btn-sm" disabled={!!ocupado} onClick={() => aBorrar && ejecutar("borrar", () => pedir(`/api/admin/subscribers?id=${aBorrar.id}`, "DELETE"), () => setABorrar(null))}>{tx("sus.deleteYes")}</button>
        </div>
      </Modal>
    </>
  );
}
