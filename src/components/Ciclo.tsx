"use client";
import { useState } from "react";
import { CalendarClock, CheckCircle2, Gift, PartyPopper, Trash2 } from "lucide-react";
import { CUPOS, DESTINATARIO_INFORME, fmtBs, nombreMes, normCedula, soloDigitos } from "@/lib/constants";
import { inp, post } from "@/lib/client";
import type { CicloData, PanelProps } from "@/lib/types";

export default function Ciclo({ periodo, fechas, rows, data, cargar, setMsg }: PanelProps) {
  const sels = data?.seleccionados ?? [];
  const calc = data?.calc;
  const estado = data?.ciclo?.estado ?? "recaudando";
  const cerrado = estado === "emitido" || estado === "informado";
  const [listaTexto, setListaTexto] = useState("");
  const [elegido, setElegido] = useState("");

  async function enviar(body: object) {
    try { await post<CicloData>("/api/ciclos", { periodo, ...body }); await cargar(); return true; }
    catch (e) { setMsg((e as Error).message); return false; }
  }
  function parseLista() {
    const items: object[] = [];
    const sinCedula: string[] = [];
    for (const linea of listaTexto.split("\n").map((l) => l.trim()).filter(Boolean)) {
      const m = linea.match(/[VEJPG]-?\d{6,9}/i);
      if (!m) { sinCedula.push(linea); continue; }
      const cedula = normCedula(m[0]);
      const ins = rows.find((i) => [i.cedulaRemitido, i.cedulaRemitente].some((c) => soloDigitos(c) === soloDigitos(cedula)));
      if (ins) items.push({ nombreApellido: ins.nombreApellido, cedula: normCedula(ins.cedulaRemitido), parroquia: ins.parroquia, banco: ins.banco, telefono: ins.telefono, correo: ins.correo, inscripcionId: ins.id });
      else items.push({ nombreApellido: linea.replace(m[0], "").replace(/^[\s,;–-]+|[\s,;–-]+$/g, ""), cedula });
    }
    return { items, sinCedula };
  }
  async function cargarLista() {
    const { items, sinCedula } = parseLista();
    if (sinCedula.length) { setMsg(`Estas líneas no tienen cédula válida y no se cargaron: ${sinCedula.join(" | ")}`); }
    if (!items.length) { if (!sinCedula.length) setMsg("Pega la lista del día 28: una persona por línea (nombre y cédula)."); return; }
    if (await enviar({ action: "add_seleccionados", items })) { setListaTexto(""); setMsg("Lista cargada."); }
  }
  async function agregarUno() {
    const ins = rows.find((i) => String(i.id) === elegido);
    if (!ins) return;
    await enviar({ action: "add_seleccionados", items: [{ nombreApellido: ins.nombreApellido, cedula: normCedula(ins.cedulaRemitido), parroquia: ins.parroquia, banco: ins.banco, telefono: ins.telefono, correo: ins.correo, inscripcionId: ins.id }] });
  }
  async function emitir() {
    if (confirm(`¿Emitir las ${CUPOS} sorpresas? Después no se podrán modificar inscripciones ni la lista.`)) {
      if (await enviar({ action: "emitir" })) setMsg("¡Sorpresas emitidas! El informe del día 2 está en la pestaña Informe.");
    }
  }

  const hitos: [string, string, string, string | null | undefined][] = [
    ["28", fechas.lista, `Recibimos la lista de las ${CUPOS} personas`, data?.ciclo?.listaRecibidaEn],
    ["1", fechas.emision, `Emitimos las ${CUPOS} sorpresas`, data?.ciclo?.emitidoEn],
    ["2", fechas.informe, `Informe a ${DESTINATARIO_INFORME}`, data?.ciclo?.informeEnviadoEn],
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <section className="rounded-[1.8rem] border border-stone-200 bg-white p-6 shadow-sm lg:col-span-2">
        <h2 className="flex items-center gap-2 text-xl font-black"><CalendarClock className="text-emerald-700" /> Ciclo {nombreMes(periodo)}</h2>
        <div className="mt-5 space-y-3">
          {hitos.map(([d, f, t, hecho]) => (
            <div key={d} className="flex gap-3 rounded-2xl border border-stone-200 p-4">
              <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-full font-black ${hecho ? "bg-emerald-800 text-white" : "bg-amber-100 text-amber-800"}`}>{hecho ? <CheckCircle2 className="h-5 w-5" /> : d}</div>
              <div><p className="font-black">{t}</p><p className="text-sm text-stone-500">{f} {hecho ? "· registrado" : ""}</p></div>
            </div>
          ))}
        </div>
        <div className="mt-5 rounded-2xl bg-emerald-900 p-5 text-white">
          <p className="text-xs font-bold text-emerald-300">Cálculo del reparto</p>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between"><span>Total verificado</span><b>{fmtBs(calc?.totalCents ?? 0)}</b></div>
            <div className="flex justify-between"><span>Fondo sorpresa (25%)</span><b className="text-amber-300">{fmtBs(calc?.fondoCents ?? 0)}</b></div>
            <div className="flex justify-between border-t border-white/20 pt-2"><span>Por persona (÷{CUPOS})</span><b className="text-lg">{fmtBs(calc?.porPersonaCents ?? 0)}</b></div>
            {!!calc?.restoCents && <p className="text-xs text-emerald-200">Sobran {calc.restoCents} céntimos: se suman de a 1 a las primeras {calc.restoCents} posiciones.</p>}
          </div>
        </div>

        {!cerrado && (
          <>
            <h3 className="mt-6 font-black">Cargar la lista del día 28</h3>
            <p className="mt-1 text-xs text-stone-500">Una persona por línea, con cédula. Si coincide con un miembro inscrito, se completan sus datos.</p>
            <textarea value={listaTexto} onChange={(e) => setListaTexto(e.target.value)} rows={6} placeholder={"María González V-20145896\nV-22314560 Ana Pérez\nJosé Rodríguez, V-19456210"} className={`${inp} mt-2`} />
            <button onClick={cargarLista} className="mt-2 w-full rounded-xl bg-emerald-800 py-3 font-black text-white">Cargar lista (máx. {CUPOS})</button>
            <div className="mt-4 flex gap-2">
              <select value={elegido} onChange={(e) => setElegido(e.target.value)} className={inp}>
                <option value="">O elige un miembro inscrito…</option>
                {rows.map((i) => <option key={i.id} value={i.id}>{i.nombreApellido} — {i.cedulaRemitido}</option>)}
              </select>
              <button onClick={agregarUno} className="shrink-0 rounded-xl bg-amber-400 px-4 font-black text-emerald-950">Añadir</button>
            </div>
          </>
        )}
        <button onClick={emitir} disabled={estado !== "lista_recibida"} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3.5 font-black text-emerald-950 disabled:opacity-40">
          <PartyPopper className="h-5 w-5" /> Emitir las {CUPOS} sorpresas (día 1)
        </button>
        {!cerrado && sels.length !== CUPOS && <p className="mt-2 text-center text-xs text-stone-500">Faltan {CUPOS - sels.length} personas para poder emitir.</p>}
      </section>

      <section className="rounded-[1.8rem] border border-stone-200 bg-white p-6 shadow-sm lg:col-span-3">
        <h2 className="text-xl font-black">Las {CUPOS} personas seleccionadas</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {Array.from({ length: CUPOS }).map((_, i) => {
            const s = sels[i];
            return s ? (
              <div key={s.id} className="rounded-3xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-start justify-between">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-800 font-black text-white">{i + 1}</span>
                  {!cerrado && <button onClick={() => enviar({ action: "remove_seleccionado", id: s.id })} aria-label={`Quitar a ${s.nombreApellido}`} className="text-stone-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}
                </div>
                <p className="mt-2 font-black">{s.nombreApellido}</p>
                <p className="text-xs text-stone-600">{s.cedula} · {s.parroquia ?? ""}<br />{s.banco ?? ""} · {s.telefono ?? ""}</p>
                <div className="mt-3 flex items-center justify-between">
                  <b className="text-emerald-800">{fmtBs(s.montoCents)}</b>
                  {cerrado && (
                    <button onClick={() => enviar({ action: "toggle_pago", id: s.id })} className={`rounded-full px-3 py-1.5 text-[11px] font-black ${s.estadoPago === "entregado" ? "bg-emerald-800 text-white" : "border border-stone-300 bg-white"}`}>
                      {s.estadoPago === "entregado" ? "✓ Entregada" : "Marcar entregada"}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div key={i} className="grid min-h-[132px] place-items-center rounded-3xl border-2 border-dashed border-stone-200 text-center text-stone-400">
                <div><Gift className="mx-auto h-6 w-6" /><p className="text-xs font-bold">Cupo {i + 1} esperando la lista del 28</p></div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
