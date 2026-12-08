"use client";
import { useMemo, useState } from "react";
import { ClipboardCopy, Download, ListOrdered } from "lucide-react";
import { soloDigitos } from "@/lib/constants";
import type { CicloData, Inscripcion } from "@/lib/types";

type Filtro = "todos" | "verificados" | "seleccionados";
type Item = { id: number; nombre: string; estado: string; pos: number | null };

export default function ListaNombres({ rows, data, periodo, setMsg }: { rows: Inscripcion[]; data: CicloData | null; periodo: string; setMsg: (s: string) => void }) {
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const items: Item[] = useMemo(() => {
    const sels = data?.seleccionados ?? [];
    if (filtro === "seleccionados") {
      return sels.map((s) => ({ id: s.id, nombre: s.nombreApellido.trim(), estado: "seleccionado", pos: s.posicion }));
    }
    const pos = new Map(sels.map((s) => [soloDigitos(s.cedula), s.posicion]));
    return rows
      .filter((r) => filtro === "todos" || r.estado === "verificado")
      .map((r) => ({
        id: r.id, nombre: r.nombreApellido.trim(), estado: r.estado,
        pos: pos.get(soloDigitos(r.cedulaRemitido)) ?? pos.get(soloDigitos(r.cedulaRemitente)) ?? null,
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [rows, data, filtro]);

  const texto = items.map((x, i) => `${i + 1}. ${x.nombre}`).join("\n");
  async function copiar() {
    try { await navigator.clipboard.writeText(texto); setMsg("Lista copiada al portapapeles."); }
    catch { setMsg("No se pudo copiar. Usa “Descargar .txt”."); }
  }
  function descargar() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + texto], { type: "text/plain;charset=utf-8" }));
    a.download = `nombres-y-apellidos-${periodo}.txt`;
    a.click();
  }

  const filtros: [Filtro, string][] = [["todos", `Todos (${rows.length})`], ["verificados", "Verificados"], ["seleccionados", "Los 12 seleccionados"]];
  return (
    <section className="rounded-[1.8rem] border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-black"><ListOrdered className="text-emerald-700" /> Lista de nombres y apellidos</h2>
          <p className="mt-1 text-sm text-stone-500">Solo nombres, sin datos personales. Orden alfabético; los seleccionados llevan su posición.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={copiar} disabled={!items.length} className="flex items-center gap-1 rounded-full border border-stone-300 px-4 py-2 text-xs font-black disabled:opacity-40"><ClipboardCopy className="h-4 w-4" /> Copiar</button>
          <button onClick={descargar} disabled={!items.length} className="flex items-center gap-1 rounded-full border border-stone-300 px-4 py-2 text-xs font-black disabled:opacity-40"><Download className="h-4 w-4" /> Descargar .txt</button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {filtros.map(([k, l]) => (
          <button key={k} onClick={() => setFiltro(k)} className={`rounded-full px-4 py-2 text-xs font-black ${filtro === k ? "bg-emerald-800 text-white" : "bg-stone-100"}`}>{l}</button>
        ))}
      </div>
      {items.length === 0 ? (
        <p className="py-12 text-center text-stone-500">No hay nombres para mostrar con este filtro.</p>
      ) : (
        <ol className="mt-4 grid gap-x-8 sm:grid-cols-2">
          {items.map((x, i) => (
            <li key={x.id} className="flex items-center gap-3 border-b border-stone-100 py-2.5 text-sm">
              <span className="w-7 shrink-0 text-right text-xs font-bold text-stone-400">{i + 1}</span>
              <span className="flex-1 font-semibold">{x.nombre}</span>
              {x.pos !== null && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-black text-amber-800">N.º {x.pos} de 12</span>}
              {filtro !== "seleccionados" && x.estado !== "verificado" && <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-500">{x.estado}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
