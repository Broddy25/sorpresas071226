"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, XCircle } from "lucide-react";
import { api } from "@/lib/client";

type Cfg = { entorno: string; baseOk: boolean; variables: { nombre: string; requerida: boolean; nota: string; configurada: boolean; valida: boolean }[] };

export default function Config({ setMsg }: { setMsg: (s: string) => void }) {
  const [c, setC] = useState<Cfg | null>(null);
  useEffect(() => { api<Cfg>("/api/admin/config").then(setC).catch((e) => setMsg((e as Error).message)); }, [setMsg]);

  const faltan = c?.variables.filter((v) => v.requerida && !v.valida).length ?? 0;
  return (
    <section className="rounded-[1.8rem] border border-stone-200 bg-white p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-xl font-black"><KeyRound className="text-emerald-700" /> Variables de Vercel</h2>
      <p className="mt-1 text-sm text-stone-500">Estado de las variables de entorno. Por seguridad nunca se muestra su valor. Para cambiarlas: Vercel → Settings → Environment Variables, y luego Redeploy.</p>
      {c && (
        <>
          <div className={`mt-4 rounded-2xl px-4 py-3 text-sm font-bold ${faltan === 0 && c.baseOk ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
            Entorno: {c.entorno} · Base de datos: {c.baseOk ? "conectada ✓" : "sin conexión ✗"} · {faltan === 0 ? "Todas las variables requeridas están bien" : `${faltan} variable(s) requerida(s) por corregir`}
          </div>
          <div className="mt-4 divide-y divide-stone-100">
            {c.variables.map((v) => (
              <div key={v.nombre} className="flex items-start gap-3 py-3">
                {v.valida ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" /> : <XCircle className={`mt-0.5 h-5 w-5 shrink-0 ${v.requerida ? "text-red-500" : "text-stone-300"}`} />}
                <div>
                  <p className="font-mono text-sm font-bold">{v.nombre} <span className="ml-1 rounded-full bg-stone-100 px-2 py-0.5 font-sans text-[10px] font-bold text-stone-600">{v.requerida ? "requerida" : "opcional"}</span></p>
                  <p className="text-xs text-stone-500">{v.nota}</p>
                  <p className={`text-xs font-bold ${v.valida ? "text-emerald-700" : v.configurada ? "text-red-600" : "text-stone-400"}`}>{v.valida ? "Configurada y válida" : v.configurada ? "Configurada pero con formato inválido" : "No configurada"}</p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
