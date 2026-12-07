"use client";
import { useState } from "react";
import { Gift, Lock } from "lucide-react";
import { post } from "@/lib/client";

export default function Login() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setCargando(true); setError("");
    try {
      await post("/api/auth", { password });
      window.location.href = "/";
    } catch (err) {
      setError((err as Error).message);
      setCargando(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4">
      <form onSubmit={entrar} className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-8 shadow-sm">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-800 text-amber-300"><Gift className="h-6 w-6" /></div>
        <h1 className="mt-4 text-2xl font-black">Dar Sorpresa</h1>
        <p className="mt-1 text-sm text-stone-500">Ingresa la clave de administrador para continuar.</p>
        <label className="mt-6 block text-xs font-bold text-stone-600" htmlFor="pw">Clave</label>
        <input id="pw" type="password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100" />
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
        <button disabled={cargando} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-800 py-3 font-black text-white hover:bg-emerald-900 disabled:opacity-60">
          <Lock className="h-4 w-4" />{cargando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
