"use client";
import { useCallback, useEffect, useState } from "react";
import { Clock, Gift, LogOut, Mail, Plus, RefreshCw, Sparkles, Trophy, Users, Wallet } from "lucide-react";
import { DESTINATARIO_INFORME, CUPOS, fmtBs, nombreMes, periodoActual, periodoFechas } from "@/lib/constants";
import { api } from "@/lib/client";
import type { CicloData, Inscripcion } from "@/lib/types";
import Formulario from "@/components/Formulario";
import Miembros from "@/components/Miembros";
import Ciclo from "@/components/Ciclo";
import Informe from "@/components/Informe";

type Tab = "inscribir" | "miembros" | "ciclo" | "informe";

export default function Page() {
  const [tab, setTab] = useState<Tab>("inscribir");
  const [periodo, setPeriodo] = useState(periodoActual());
  const [rows, setRows] = useState<Inscripcion[]>([]);
  const [data, setData] = useState<CicloData | null>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const fechas = periodoFechas(periodo);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([
        api<Inscripcion[]>(`/api/inscripciones?periodo=${periodo}`),
        api<CicloData>(`/api/ciclos?periodo=${periodo}`),
      ]);
      setRows(a); setData(b);
    } catch (e) { setMsg((e as Error).message); }
    setLoading(false);
  }, [periodo]);
  useEffect(() => { cargar(); }, [cargar]);

  async function salir() {
    await fetch("/api/auth", { method: "DELETE" });
    window.location.href = "/login";
  }

  const calc = data?.calc;
  const props = { periodo, fechas, rows, data, cargar, setMsg };
  const tabs: [Tab, string, typeof Plus][] = [
    ["inscribir", "Inscribir miembro", Plus],
    ["miembros", `Miembros (${rows.length})`, Users],
    ["ciclo", `Ciclo y 12 seleccionados (${data?.seleccionados.length ?? 0}/${CUPOS})`, Trophy],
    ["informe", "Informe día 2", Mail],
  ];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-[#FFFBF2]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-800 text-amber-300"><Gift className="h-6 w-6" /></div>
            <div>
              <p className="text-lg font-black leading-none">Dar <span className="text-emerald-800">Sorpresa</span></p>
              <p className="text-xs text-stone-500">Solidaridad mensual: {CUPOS} sorpresas el día 1</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="periodo" className="text-xs font-bold text-stone-500">Periodo</label>
            <input id="periodo" type="month" value={periodo} onChange={(e) => e.target.value && setPeriodo(e.target.value)}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold" />
            <button onClick={cargar} aria-label="Actualizar" className="rounded-xl border border-stone-300 bg-white p-2.5 hover:bg-stone-50">
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button onClick={salir} aria-label="Cerrar sesión" className="rounded-xl border border-stone-300 bg-white p-2.5 hover:bg-stone-50">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-3">
          {tabs.map(([k, label, Icon]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${tab === k ? "bg-emerald-800 text-white" : "border border-stone-200 bg-white text-stone-600 hover:border-emerald-700"}`}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </nav>
      </header>

      <section className="mx-auto max-w-7xl px-4 pt-6">
        <div className="rounded-[2rem] bg-emerald-900 p-6 text-white shadow-xl sm:p-10">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-emerald-950"><Sparkles className="h-3.5 w-3.5" />{nombreMes(periodo)}</span>
          <h1 className="mt-4 max-w-3xl text-3xl font-black leading-tight sm:text-5xl">Una sorpresa que llega el día 1, para {CUPOS} personas.</h1>
          <p className="mt-3 max-w-2xl text-emerald-100">Registra a cada miembro con su comprobante de pago. Se reparte el <b className="text-amber-300">25% de lo verificado</b> entre las {CUPOS} personas de la lista del día 28.</p>
          <p className="mt-4 text-xs text-emerald-200">Lista: {fechas.lista} · Emisión: {fechas.emision} · Informe a {DESTINATARIO_INFORME}: {fechas.informe}</p>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {([
            [Users, "Miembros inscritos", String(data?.resumen.miembros ?? 0), nombreMes(periodo)],
            [Wallet, "Total verificado", fmtBs(calc?.totalCents ?? 0), `${data?.resumen.verificados ?? 0} comprobantes verificados`],
            [Gift, "Fondo sorpresa (25%)", fmtBs(calc?.fondoCents ?? 0), `${fmtBs(calc?.porPersonaCents ?? 0)} por persona`],
            [Clock, "Pendientes por verificar", String(data?.resumen.pendientes ?? 0), "revisa el comprobante y el monto"],
          ] as const).map(([Icon, t, v, s]) => (
            <div key={t} className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
              <Icon className="h-6 w-6 text-emerald-700" />
              <p className="mt-3 text-xs font-bold text-stone-500">{t}</p>
              <p className="mt-1 truncate text-2xl font-black">{v}</p>
              <p className="text-xs text-stone-500">{s}</p>
            </div>
          ))}
        </div>
        {msg && (
          <div role="status" className="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            <span>{msg}</span><button onClick={() => setMsg("")} aria-label="Cerrar aviso">✕</button>
          </div>
        )}
      </section>

      <main className="mx-auto max-w-7xl px-4 py-6 pb-20">
        {tab === "inscribir" && <Formulario {...props} onDone={() => { cargar(); setTab("miembros"); setMsg("Miembro inscrito. Revisa su comprobante y verifícalo en Miembros."); }} />}
        {tab === "miembros" && <Miembros {...props} />}
        {tab === "ciclo" && <Ciclo {...props} />}
        {tab === "informe" && <Informe {...props} />}
      </main>
      <footer className="border-t bg-white py-6 text-center text-xs text-stone-500">
        Dar Sorpresa · El 28 se recibe la lista, el 1 se emiten las {CUPOS} sorpresas y el 2 se envía el informe a {DESTINATARIO_INFORME}
      </footer>
    </div>
  );
}
