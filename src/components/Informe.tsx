"use client";
import { useEffect, useState } from "react";
import { FileText, Send } from "lucide-react";
import { DESTINATARIO_INFORME } from "@/lib/constants";
import { api, post } from "@/lib/client";
import type { CicloData, PanelProps } from "@/lib/types";

export default function Informe({ periodo, fechas, data, cargar, setMsg }: PanelProps) {
  const [inf, setInf] = useState<{ asunto: string; contenido: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const estado = data?.ciclo?.estado;
  const puedeEnviar = estado === "emitido" || estado === "informado";
  const mensuales = (data?.informes ?? []).filter((i) => i.tipo === "mensual");

  useEffect(() => {
    api<{ asunto: string; contenido: string }>(`/api/informe?periodo=${periodo}`).then(setInf).catch((e) => setMsg((e as Error).message));
  }, [periodo, data, setMsg]);

  async function enviar() {
    setEnviando(true);
    try {
      const r = await post<CicloData>("/api/ciclos", { periodo, action: "enviar_informe" });
      await cargar();
      if (r.envio?.enviado) setMsg(`Informe enviado a ${DESTINATARIO_INFORME}.`);
      else {
        setMsg(`Informe registrado. Se abrió tu correo para enviarlo a ${DESTINATARIO_INFORME} (el envío automático requiere RESEND_API_KEY).`);
        window.location.href = `mailto:${DESTINATARIO_INFORME}?subject=${encodeURIComponent(r.envio?.asunto ?? "")}&body=${encodeURIComponent(r.envio?.contenido ?? "")}`;
      }
    } catch (e) { setMsg((e as Error).message); }
    setEnviando(false);
  }

  return (
    <section className="rounded-[1.8rem] border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-black"><FileText className="text-emerald-700" /> Informe mensual (día 2)</h2>
          <p className="mt-1 text-sm text-stone-500">Se envía el {fechas.informe} a <b>{DESTINATARIO_INFORME}</b>. Si el correo automático está configurado, sale solo ese día.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => window.print()} className="rounded-full border border-stone-300 px-4 py-2 text-xs font-black">Imprimir / PDF</button>
          <button onClick={enviar} disabled={!puedeEnviar || enviando} className="flex items-center gap-2 rounded-full bg-emerald-800 px-5 py-2.5 text-sm font-black text-white disabled:opacity-40">
            <Send className="h-4 w-4" />{enviando ? "Enviando…" : estado === "informado" ? "Reenviar informe" : "Enviar informe"}
          </button>
        </div>
      </div>
      {!puedeEnviar && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">El informe se puede enviar después de emitir las sorpresas.</p>}
      <pre className="mt-5 whitespace-pre-wrap rounded-3xl bg-stone-900 p-6 font-mono text-sm leading-relaxed text-stone-100">{inf?.contenido ?? "Cargando…"}</pre>
      <h3 className="mt-6 font-black">Informes registrados</h3>
      {mensuales.length === 0 ? (
        <p className="mt-2 text-sm text-stone-500">Todavía no se ha enviado el informe de este periodo.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {mensuales.map((i) => (
            <div key={i.id} className="flex flex-wrap justify-between gap-2 rounded-2xl bg-stone-50 p-4 text-sm">
              <span><b>{i.asunto}</b><br /><span className="text-xs text-stone-500">Para {i.destinatario} · {new Date(i.createdAt).toLocaleString("es-VE")}</span></span>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800">{i.estado}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
