"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/brand/Icon";
import { Field, Modal } from "@/components/admin/ui";
import DataTable, { type Columna } from "@/components/admin/DataTable";
import { useAdmT } from "@/components/admin/useAdmT";
import { pedir } from "@/components/admin/pedir";
import { normalizar } from "@/lib/admin-sort";

type Fila = { id: number; slug: string; name: string; nameEn: string; productos: number };
type Dialogo = { tipo: "editar"; fila: Fila | null } | { tipo: "unir"; fila: Fila } | { tipo: "borrar"; fila: Fila } | null;

/** Clave para detectar repetidas: «Mann-Filter», «MANN filter» y «Mann» se parecen. */
const clave = (s: string) => normalizar(s).replace(/[^a-z0-9]/g, "");

export default function MarcasAdmin({ filas }: { filas: Fila[] }) {
  const { tx } = useAdmT();
  const router = useRouter();
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [nombre, setNombre] = useState("");
  const [nombreEn, setNombreEn] = useState("");
  const [destino, setDestino] = useState<number | "">("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // Marcas que probablemente son la misma (una contiene a la otra).
  const parecidas = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const a of filas) for (const b of filas) {
      if (a.id === b.id) continue;
      const ka = clave(a.name), kb = clave(b.name);
      if (ka.length >= 3 && kb.length >= 3 && (ka.startsWith(kb) || kb.startsWith(ka))) m.set(a.id, [...(m.get(a.id) ?? []), b.name]);
    }
    return m;
  }, [filas]);

  const abrir = (d: Dialogo) => {
    setError(null);
    if (d?.tipo === "editar") { setNombre(d.fila?.name ?? ""); setNombreEn(d.fila?.nameEn ?? ""); }
    if (d?.tipo === "unir") setDestino("");
    setDialogo(d);
  };

  async function ejecutar(fn: () => Promise<unknown>, ok: string) {
    setOcupado(true);
    setError(null);
    try {
      await fn();
      setDialogo(null);
      setAviso(ok);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  const columnas = useMemo<Columna<Fila>[]>(() => [
    {
      key: "name", label: tx("mar.col.name"), value: (r) => r.name, className: "font-medium",
      render: (r) => (
        <span className="flex flex-wrap items-center gap-2">
          {r.name}
          {parecidas.has(r.id) && <span className="badge badge-warn" title={parecidas.get(r.id)!.join(", ")}>{tx("mar.similar")}</span>}
        </span>
      ),
    },
    { key: "nameEn", label: tx("mar.col.nameEn"), value: (r) => r.nameEn, className: "text-slate-500" },
    { key: "productos", label: tx("mar.col.products"), value: (r) => r.productos, numeric: true, format: "0", render: (r) => <Link className="hover:underline" href={`/admin/productos?marca=${encodeURIComponent(r.name)}`}>{r.productos}</Link> },
    { key: "slug", label: "URL", value: (r) => `/catalogo?marca=${r.slug}`, hidden: true },
  ], [tx, parecidas]);

  return (
    <>
      {aviso && <p role="status" className="m-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{aviso}</p>}
      <DataTable
        rows={filas}
        columns={columnas}
        rowKey={(r) => r.id}
        initialSort={{ key: "name", dir: "asc" }}
        exportName={tx("mar.title")}
        caption={tx("mar.title")}
        toolbar={<button type="button" className="btn btn-primary btn-sm" onClick={() => abrir({ tipo: "editar", fila: null })}><Icon name="plus" size={14} /> {tx("mar.new")}</button>}
        actions={(r) => (
          <div className="flex justify-end gap-1">
            <button type="button" className="btn btn-quiet btn-xs" onClick={() => abrir({ tipo: "editar", fila: r })}><Icon name="edit" size={12} /> {tx("mar.edit")}</button>
            <button type="button" className="btn btn-ghost btn-xs" onClick={() => abrir({ tipo: "unir", fila: r })} disabled={filas.length < 2}><Icon name="layers" size={12} /> {tx("mar.merge")}</button>
            {r.productos === 0 && (
              <button type="button" className="btn btn-danger btn-xs" onClick={() => abrir({ tipo: "borrar", fila: r })} aria-label={`${tx("mar.delete")} ${r.name}`}><Icon name="trash" size={12} /></button>
            )}
          </div>
        )}
      />

      <Modal open={dialogo?.tipo === "editar"} title={dialogo?.tipo === "editar" && dialogo.fila ? tx("mar.editTitle") : tx("mar.new")} onClose={() => (ocupado ? null : setDialogo(null))}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const id = dialogo?.tipo === "editar" ? dialogo.fila?.id : undefined;
            ejecutar(() => pedir("/api/admin/brands", "POST", { id, name: nombre, nameEn: nombreEn || null }), tx("mar.saved"));
          }}
        >
          <Field label={tx("mar.col.name")}><input className="input" value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={60} autoFocus /></Field>
          <Field label={tx("mar.col.nameEn")} hint={tx("mar.nameEnHint")}><input className="input" value={nombreEn} onChange={(e) => setNombreEn(e.target.value)} maxLength={60} /></Field>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDialogo(null)} disabled={ocupado}>{tx("com.cancel")}</button>
            <button className="btn btn-primary btn-sm" disabled={ocupado}>{ocupado ? tx("com.saving") : tx("com.save")}</button>
          </div>
        </form>
      </Modal>

      <Modal open={dialogo?.tipo === "unir"} title={tx("mar.mergeTitle")} onClose={() => (ocupado ? null : setDialogo(null))}>
        {dialogo?.tipo === "unir" && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (destino) ejecutar(() => pedir("/api/admin/brands", "POST", { action: "unir", fromId: dialogo.fila.id, toId: destino }), tx("mar.merged"));
            }}
          >
            <p className="text-sm text-slate-600">{tx("mar.mergeLead", { name: dialogo.fila.name, n: dialogo.fila.productos })}</p>
            <Field label={tx("mar.mergeInto")}>
              <select className="input" value={destino} onChange={(e) => setDestino(e.target.value ? Number(e.target.value) : "")} required>
                <option value="">—</option>
                {filas.filter((f) => f.id !== dialogo.fila.id).map((f) => <option key={f.id} value={f.id}>{f.name} ({f.productos})</option>)}
              </select>
            </Field>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDialogo(null)} disabled={ocupado}>{tx("com.cancel")}</button>
              <button className="btn btn-primary btn-sm" disabled={ocupado || !destino}>{ocupado ? tx("com.saving") : tx("mar.mergeYes")}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={dialogo?.tipo === "borrar"} title={tx("mar.delete")} onClose={() => (ocupado ? null : setDialogo(null))}>
        {dialogo?.tipo === "borrar" && (
          <>
            <p className="text-sm text-slate-600">{tx("mar.deleteLead", { name: dialogo.fila.name })}</p>
            {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDialogo(null)} disabled={ocupado}>{tx("com.cancel")}</button>
              <button type="button" className="btn btn-danger btn-sm" disabled={ocupado} onClick={() => ejecutar(() => pedir(`/api/admin/brands?id=${dialogo.fila.id}`, "DELETE"), tx("mar.deleted"))}>{tx("mar.deleteYes")}</button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
