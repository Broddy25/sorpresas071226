"use client";
import { useState } from "react";
import { CheckCircle2, Download, Eye, Search, Trash2, Users, XCircle } from "lucide-react";
import { fmtBs } from "@/lib/constants";
import { api, inp } from "@/lib/client";
import type { Inscripcion, PanelProps } from "@/lib/types";

const celdaCsv = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = "'" + s; // evita inyección de fórmulas en Excel
  return `"${s.replace(/"/g, '""')}"`;
};

export default function Miembros({ rows, cargar, setMsg, periodo }: PanelProps) {
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [detalle, setDetalle] = useState<Inscripcion | null>(null);
  const filtrados = rows.filter((r) => (filtro === "todos" || r.estado === filtro) && JSON.stringify({ ...r, textoOcr: "" }).toLowerCase().includes(q.toLowerCase()));

  async function accion(fn: () => Promise<unknown>) {
    try { await fn(); await cargar(); } catch (e) { setMsg((e as Error).message); }
  }
  const patch = (id: number, body: object) => accion(() => api(`/api/inscripciones/${id}`, { method: "PATCH", body: JSON.stringify(body) }));
  const borrar = (id: number) => { if (confirm("¿Eliminar esta inscripción?")) accion(() => api(`/api/inscripciones/${id}`, { method: "DELETE" })); };
  async function ver(id: number) {
    try { setDetalle(await api<Inscripcion>(`/api/inscripciones/${id}`)); } catch (e) { setMsg((e as Error).message); }
  }
  function csv() {
    const head = "Cedula remitente,Cedula remitido,Nombre,Correo,Telefono,Parroquia,Banco,Referencia,Monto (Bs),Estado\n";
    const body = filtrados.map((r) => [r.cedulaRemitente, r.cedulaRemitido, r.nombreApellido, r.correo, r.telefono, r.parroquia, r.banco, r.referencia, (r.montoCents / 100).toFixed(2), r.estado].map(celdaCsv).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + head + body], { type: "text/csv;charset=utf-8" }));
    a.download = `dar-sorpresa-${periodo}.csv`; a.click();
  }

  return (
    <section className="rounded-[1.8rem] border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-black">Miembros y comprobantes</h2>
        <button onClick={csv} className="flex items-center gap-1 rounded-full border border-stone-300 px-4 py-2 text-xs font-black"><Download className="h-4 w-4" /> Exportar CSV</button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, cédula, referencia, banco, parroquia…" className={`${inp} pl-9`} />
        </div>
        {["todos", "pendiente", "verificado", "rechazado"].map((f) => (
          <button key={f} onClick={() => setFiltro(f)} className={`rounded-full px-4 py-2 text-xs font-black capitalize ${filtro === f ? "bg-emerald-800 text-white" : "bg-stone-100"}`}>{f}</button>
        ))}
      </div>
      {filtrados.length === 0 ? (
        <div className="py-16 text-center text-stone-500">
          <Users className="mx-auto h-10 w-10 text-stone-300" />
          <p className="mt-2 font-bold">No hay miembros que mostrar en este periodo.</p>
          <p className="text-sm">Inscribe al primero desde la pestaña “Inscribir miembro”.</p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr className="border-b text-xs text-stone-500"><th className="py-2 pr-3">Miembro</th><th className="pr-3">Remitente → remitido</th><th className="pr-3">Parroquia / banco</th><th className="pr-3">Referencia</th><th className="pr-3">Monto</th><th className="pr-3">Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {filtrados.map((r) => (
                <tr key={r.id} className="border-b last:border-0 hover:bg-amber-50/50">
                  <td className="py-3 pr-3"><b>{r.nombreApellido}</b><br /><span className="text-xs text-stone-500">{r.correo} · {r.telefono}</span></td>
                  <td className="pr-3 text-xs">{r.cedulaRemitente}<br />→ {r.cedulaRemitido}</td>
                  <td className="pr-3 text-xs">{r.parroquia}<br />{r.banco}</td>
                  <td className="pr-3 text-xs">{r.referencia}<br /><span className="text-stone-500">{r.fechaHora ?? ""}</span></td>
                  <td className="pr-3 font-black">{fmtBs(r.montoCents)}</td>
                  <td className="pr-3"><span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${r.estado === "verificado" ? "bg-emerald-100 text-emerald-800" : r.estado === "rechazado" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>{r.estado}</span></td>
                  <td>
                    <div className="flex gap-1">
                      <button title="Ver detalle" aria-label="Ver detalle" onClick={() => ver(r.id)} className="rounded-lg bg-stone-100 p-2"><Eye className="h-4 w-4" /></button>
                      <button title="Verificar" aria-label="Verificar" onClick={() => patch(r.id, { estado: "verificado" })} className="rounded-lg bg-emerald-100 p-2 text-emerald-800"><CheckCircle2 className="h-4 w-4" /></button>
                      <button title="Rechazar" aria-label="Rechazar" onClick={() => patch(r.id, { estado: "rechazado" })} className="rounded-lg bg-red-50 p-2 text-red-600"><XCircle className="h-4 w-4" /></button>
                      <button title="Eliminar" aria-label="Eliminar" onClick={() => borrar(r.id)} className="rounded-lg bg-stone-100 p-2 text-stone-500"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {detalle && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setDetalle(null)}>
          <div role="dialog" aria-modal="true" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between"><h3 className="text-xl font-black">{detalle.nombreApellido}</h3><button onClick={() => setDetalle(null)} aria-label="Cerrar"><XCircle className="h-6 w-6" /></button></div>
            {detalle.imagenData
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={detalle.imagenData} alt="Comprobante" className="mt-4 max-h-80 w-full rounded-2xl bg-stone-100 object-contain" />
              : <div className="mt-4 rounded-2xl bg-stone-100 p-6 text-center text-sm text-stone-500">Sin imagen guardada ({detalle.imagenNombre || "sin archivo"})</div>}
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              {([
                ["Cédula remitente", detalle.cedulaRemitente], ["Cédula remitido", detalle.cedulaRemitido], ["Correo", detalle.correo], ["Teléfono", detalle.telefono],
                ["Parroquia", detalle.parroquia], ["Banco que usa", detalle.banco], ["Referencia", detalle.referencia], ["Fecha y hora", detalle.fechaHora],
                ["Celular origen (últimos 4)", detalle.celularOrigen], ["Celular destino", detalle.celularDestino], ["ID receptor", detalle.identificacionReceptor],
                ["Banco emisor", detalle.bancoEmisor], ["Banco receptor", detalle.bancoReceptor], ["Monto", fmtBs(detalle.montoCents)], ["Concepto", detalle.concepto], ["Estado", detalle.estado],
              ] as const).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-stone-50 p-3"><p className="text-[11px] font-bold text-stone-500">{k}</p><p className="font-semibold">{v || "—"}</p></div>
              ))}
            </div>
            {detalle.textoOcr && <pre className="mt-4 whitespace-pre-wrap rounded-xl bg-stone-900 p-4 text-xs text-stone-100">{detalle.textoOcr}</pre>}
          </div>
        </div>
      )}
    </section>
  );
}
