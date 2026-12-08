"use client";
import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Send, TrendingUp } from "lucide-react";
import { DESTINATARIO_INFORME, fmtBs } from "@/lib/constants";
import { api, post } from "@/lib/client";
import type { PanelProps } from "@/lib/types";

type Dia = { fecha: string; cents: number; acumulado: number };
type Diario = {
  asunto: string; contenido: string;
  avance: { totalCents: number; fondoCents: number; porPersonaCents: number; hoyCents: number; promedioCents: number; proyeccionCents: number | null; diaActual: number; diasMes: number; pendientes: number; pendientesCents: number; dias: Dia[] };
  historial: { id: number; fecha: string | null; estado: string; createdAt: string }[];
};

export default function InformeDiario({ periodo, setMsg }: Pick<PanelProps, "periodo" | "setMsg">) {
  const [d, setD] = useState<Diario | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    try { setD(await api<Diario>(`/api/informe-diario?periodo=${periodo}`)); } catch (e) { setMsg((e as Error).message); }
  }, [periodo, setMsg]);
  useEffect(() => { cargar(); }, [cargar]);

  async function enviar() {
    setEnviando(true);
    try {
      const r = await post<{ enviado: boolean; asunto: string; contenido: string }>("/api/informe-diario", { periodo });
      await cargar();
      if (r.enviado) setMsg(`Informe diario enviado a ${DESTINATARIO_INFORME}.`);
      else {
        setMsg(`Informe diario registrado. Se abrió tu correo para enviarlo a ${DESTINATARIO_INFORME} (el envío automático requiere RESEND_API_KEY).`);
        window.location.href = `mailto:${DESTINATARIO_INFORME}?subject=${encodeURIComponent(r.asunto)}&body=${encodeURIComponent(r.contenido)}`;
      }
    } catch (e) { setMsg((e as Error).message); }
    setEnviando(false);
  }

  const a = d?.avance;
  const max = Math.max(a?.totalCents ?? 0, 1);
  return (
    <section className="rounded-[1.8rem] border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-black"><TrendingUp className="text-emerald-700" /> Informe diario de avance del fondo</h2>
          <p className="mt-1 text-sm text-stone-500">Avance del mes día por día. Un cron de GitHub lo envía a <b>{DESTINATARIO_INFORME}</b> cada día; aquí puedes generarlo cuando quieras.</p>
        </div>
        <button onClick={enviar} disabled={enviando || !d} className="flex items-center gap-2 rounded-full bg-emerald-800 px-5 py-2.5 text-sm font-black text-white disabled:opacity-40">
          <Send className="h-4 w-4" />{enviando ? "Enviando…" : "Enviar informe diario"}
        </button>
      </div>
      {a && (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {([
              ["Verificado acumulado", fmtBs(a.totalCents), `día ${a.diaActual} de ${a.diasMes}`],
              ["Fondo (25%)", fmtBs(a.fondoCents), `${fmtBs(a.porPersonaCents)} por persona`],
              ["Verificado hoy", fmtBs(a.hoyCents), `promedio ${fmtBs(a.promedioCents)}/día`],
              ["Proyección a fin de mes", a.proyeccionCents === null ? "—" : fmtBs(a.proyeccionCents), a.proyeccionCents === null ? "mes cerrado" : "estimación lineal"],
            ] as const).map(([t, v, s]) => (
              <div key={t} className="rounded-2xl bg-stone-50 p-4"><p className="text-xs font-bold text-stone-500">{t}</p><p className="mt-1 truncate text-lg font-black">{v}</p><p className="text-xs text-stone-500">{s}</p></div>
            ))}
          </div>
          {a.pendientes > 0 && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{a.pendientes} comprobantes pendientes ({fmtBs(a.pendientesCents)}) aún no suman al fondo.</p>}
          <div className="mt-5 max-h-64 space-y-1.5 overflow-y-auto">
            {a.dias.map((x) => (
              <div key={x.fecha} className="flex items-center gap-3 text-xs">
                <span className="w-12 shrink-0 font-bold text-stone-500">{x.fecha.slice(8)}/{x.fecha.slice(5, 7)}</span>
                <div className="h-3 flex-1 rounded-full bg-stone-100"><div className="h-3 rounded-full bg-emerald-700" style={{ width: `${(x.acumulado / max) * 100}%` }} /></div>
                <span className="w-28 shrink-0 text-right font-semibold">{x.cents ? "+" + fmtBs(x.cents) : "—"}</span>
              </div>
            ))}
          </div>
        </>
      )}
      <pre className="mt-5 max-h-72 overflow-auto whitespace-pre-wrap rounded-2xl bg-stone-900 p-5 font-mono text-xs leading-relaxed text-stone-100">{d?.contenido ?? "Cargando…"}</pre>
      <h3 className="mt-5 flex items-center gap-2 font-black"><CalendarDays className="h-4 w-4" /> Últimos informes diarios</h3>
      {(d?.historial ?? []).length === 0 ? <p className="mt-2 text-sm text-stone-500">Todavía no hay informes diarios registrados.</p> : (
        <div className="mt-2 space-y-1.5">
          {d!.historial.map((h) => (
            <div key={h.id} className="flex justify-between rounded-xl bg-stone-50 px-3 py-2 text-sm"><span>{h.fecha}</span><span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-black text-emerald-800">{h.estado}</span></div>
          ))}
        </div>
      )}
    </section>
  );
}
