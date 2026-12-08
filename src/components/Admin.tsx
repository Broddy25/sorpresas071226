"use client";
import { useCallback, useEffect, useState } from "react";
import { KeyRound, Lock, LogOut, Mail, ShieldCheck, Trophy, Users } from "lucide-react";
import { api, post } from "@/lib/client";
import type { CicloData, Inscripcion } from "@/lib/types";
import Ciclo from "./Ciclo";
import Config from "./Config";
import Informe from "./Informe";
import InformeDiario from "./InformeDiario";
import Miembros from "./Miembros";

type Sub = "seleccionados" | "miembros" | "informes" | "variables";
type Props = {
  periodo: string;
  fechas: { lista: string; emision: string; informe: string };
  setMsg: (s: string) => void;
  refrescarPublico: () => void;
};

export default function Admin({ periodo, fechas, setMsg, refrescarPublico }: Props) {
  const [sesion, setSesion] = useState<boolean | null>(null);
  const [configurado, setConfigurado] = useState(true);
  const [pw, setPw] = useState("");
  const [error, setError] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [sub, setSub] = useState<Sub>("seleccionados");
  const [rows, setRows] = useState<Inscripcion[]>([]);
  const [data, setData] = useState<CicloData | null>(null);

  useEffect(() => {
    api<{ admin: boolean; configurado: boolean }>("/api/auth")
      .then((r) => { setConfigurado(r.configurado); setSesion(r.admin); })
      .catch(() => setSesion(false));
  }, []);

  const cargar = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([
        api<Inscripcion[]>(`/api/inscripciones?periodo=${periodo}`),
        api<CicloData>(`/api/ciclos?periodo=${periodo}`),
      ]);
      setRows(a); setData(b); refrescarPublico();
    } catch (e) {
      const m = (e as Error).message;
      if (m === "No autorizado") setSesion(false); else setMsg(m);
    }
  }, [periodo, refrescarPublico, setMsg]);
  useEffect(() => { if (sesion) cargar(); }, [sesion, cargar]);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setEntrando(true); setError("");
    try { await post("/api/auth", { password: pw }); setPw(""); setSesion(true); }
    catch (err) { setError((err as Error).message); }
    setEntrando(false);
  }
  async function salir() {
    await fetch("/api/auth", { method: "DELETE" });
    setSesion(false); setRows([]); setData(null);
  }

  if (sesion === null) return <p className="py-16 text-center text-stone-500">Cargando…</p>;

  if (!sesion) {
    const formatoOk = /^(?=(?:.*[A-Za-z]){4})(?=(?:.*\d){4})[A-Za-z\d]{8}$/.test(pw);
    return (
      <form onSubmit={entrar} className="mx-auto max-w-sm rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-800 text-amber-300"><ShieldCheck className="h-6 w-6" /></div>
        <h2 className="mt-4 text-2xl font-black">Módulo Admin</h2>
        <p className="mt-1 text-sm text-stone-500">Aquí se administran los 12 seleccionados, los miembros, los informes y las variables. Ingresa la clave de <b>4 letras y 4 números</b>.</p>
        {!configurado && <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">El administrador aún no está configurado: define ADMIN_PASSWORD (4 letras + 4 números) y SESSION_SECRET en las variables de Vercel.</p>}
        <label htmlFor="pw" className="mt-5 block text-xs font-bold text-stone-600">Clave</label>
        <input id="pw" type="password" autoComplete="current-password" maxLength={8} required value={pw} onChange={(e) => setPw(e.target.value)}
          className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 font-mono tracking-widest outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100" />
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
        <button disabled={entrando || !formatoOk} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-800 py-3 font-black text-white hover:bg-emerald-900 disabled:opacity-50">
          <Lock className="h-4 w-4" />{entrando ? "Entrando…" : "Entrar al Admin"}
        </button>
      </form>
    );
  }

  const subs: [Sub, string, typeof Users][] = [
    ["seleccionados", `12 seleccionados (${data?.seleccionados.length ?? 0}/12)`, Trophy],
    ["miembros", `Miembros (${rows.length})`, Users],
    ["informes", "Informes", Mail],
    ["variables", "Variables de Vercel", KeyRound],
  ];
  const props = { periodo, fechas, rows, data, cargar, setMsg };
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1">
          {subs.map(([k, label, Icon]) => (
            <button key={k} onClick={() => setSub(k)} className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${sub === k ? "bg-amber-400 text-emerald-950" : "border border-stone-200 bg-white text-stone-600 hover:border-emerald-700"}`}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </div>
        <button onClick={salir} className="flex items-center gap-2 rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-bold"><LogOut className="h-4 w-4" /> Cerrar sesión admin</button>
      </div>
      {sub === "seleccionados" && <Ciclo {...props} />}
      {sub === "miembros" && <Miembros {...props} />}
      {sub === "informes" && <div className="space-y-5"><InformeDiario periodo={periodo} setMsg={setMsg} /><Informe {...props} /></div>}
      {sub === "variables" && <Config setMsg={setMsg} />}
    </div>
  );
}
