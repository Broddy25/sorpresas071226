"use client";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { post } from "@/lib/client";

const FORMATO = /^(?=(?:.*[A-Za-z]){4})(?=(?:.*\d){4})[A-Za-z\d]{8}$/;

export default function CambiarClave({ inicial, onCambiada, setMsg }: { inicial: boolean; onCambiada: () => void; setMsg: (s: string) => void }) {
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetir, setRepetir] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const listo = FORMATO.test(actual) && FORMATO.test(nueva) && nueva === repetir;
  const campo = "mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5 font-mono tracking-widest outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100";

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true); setError("");
    try {
      await post("/api/admin/clave", { actual, nueva });
      setActual(""); setNueva(""); setRepetir("");
      onCambiada(); setMsg("Clave del Admin cambiada. Úsala la próxima vez que entres.");
    } catch (err) { setError((err as Error).message); }
    setGuardando(false);
  }

  return (
    <form onSubmit={guardar} className="mx-auto max-w-md rounded-[1.8rem] border border-stone-200 bg-white p-6 shadow-sm">
      <h2 className="flex items-center gap-2 text-xl font-black"><ShieldCheck className="text-emerald-700" /> Cambiar clave del Admin</h2>
      <p className="mt-1 text-sm text-stone-500">La nueva clave debe tener exactamente <b>4 letras y 4 números</b>. Se guarda cifrada en la base de datos.</p>
      {inicial && <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">Sigues usando la clave inicial. Cámbiala ahora: es una clave conocida y cualquiera que la adivine vería los datos de los miembros.</p>}
      <label htmlFor="ca" className="mt-4 block text-xs font-bold text-stone-600">Clave actual</label>
      <input id="ca" type="password" autoComplete="current-password" maxLength={8} value={actual} onChange={(e) => setActual(e.target.value)} className={campo} />
      <label htmlFor="cn" className="mt-3 block text-xs font-bold text-stone-600">Clave nueva</label>
      <input id="cn" type="password" autoComplete="new-password" maxLength={8} value={nueva} onChange={(e) => setNueva(e.target.value)} className={campo} />
      <label htmlFor="cr" className="mt-3 block text-xs font-bold text-stone-600">Repite la clave nueva</label>
      <input id="cr" type="password" autoComplete="new-password" maxLength={8} value={repetir} onChange={(e) => setRepetir(e.target.value)} className={campo} />
      {repetir && nueva !== repetir && <p className="mt-2 text-xs font-bold text-red-600">Las claves no coinciden.</p>}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{error}</p>}
      <button disabled={!listo || guardando} className="mt-5 w-full rounded-2xl bg-emerald-800 py-3 font-black text-white hover:bg-emerald-900 disabled:opacity-50">{guardando ? "Guardando…" : "Guardar nueva clave"}</button>
    </form>
  );
}
