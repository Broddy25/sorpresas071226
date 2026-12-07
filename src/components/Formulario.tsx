"use client";
import { useRef, useState } from "react";
import { ClipboardPaste, ImageIcon, ScanText, ShieldCheck, UploadCloud, Users } from "lucide-react";
import { BANCOS, PARROQUIAS, nombreMes } from "@/lib/constants";
import { extraerDatos, TEXTO_EJEMPLO, ultimos4Celular, vacio, type DatosComprobante } from "@/lib/ocr-parser";
import { inp, lbl, post } from "@/lib/client";
import type { PanelProps } from "@/lib/types";

const CAMPOS_COMP = [
  ["referencia", "N° de referencia *", "000123456789"],
  ["fechaHora", "Fecha y hora", "15/06/2026 10:32 AM"],
  ["celularOrigen", "Celular de origen (últimos 4)", "4567"],
  ["celularDestino", "N° celular de destino", "04147654321"],
  ["identificacionReceptor", "Identificación del receptor", "V-12345678"],
  ["concepto", "Concepto", "Aporte Dar Sorpresa"],
] as const;

export default function Formulario({ periodo, onDone }: PanelProps & { onDone: () => void }) {
  const [form, setForm] = useState({ cedulaRemitente: "", cedulaRemitido: "", nombreApellido: "", correo: "", telefono: "", parroquia: "", banco: "" });
  const [comp, setComp] = useState<DatosComprobante>({ ...vacio });
  const [textoOcr, setTextoOcr] = useState("");
  const [imagenNombre, setImagenNombre] = useState("");
  const [imagenData, setImagenData] = useState("");
  const [ocrEstado, setOcrEstado] = useState("");
  const [ocrProgreso, setOcrProgreso] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const setF = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));
  const setC = (k: string, v: string) => setComp((p) => ({ ...p, [k]: v }));

  async function procesarArchivo(file: File) {
    if (!file.type.startsWith("image/")) { setError("Sube una imagen (JPG, PNG o captura de pantalla)."); return; }
    setError(""); setImagenNombre(file.name);
    const dataUrl = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(file); });
    const img = new Image(); img.src = dataUrl;
    await new Promise((r) => { img.onload = r; });
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1000 / img.width);
    canvas.width = img.width * scale; canvas.height = img.height * scale;
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const comprimida = canvas.toDataURL("image/jpeg", 0.75);
    setImagenData(comprimida);

    setOcrEstado("Leyendo el comprobante con OCR en español…"); setOcrProgreso(0);
    try {
      const Tesseract = (await import("tesseract.js")).default;
      const result = await Tesseract.recognize(comprimida, "spa", {
        logger: (m: { status: string; progress: number }) => { if (m.status === "recognizing text") setOcrProgreso(Math.round(m.progress * 100)); },
      });
      const texto = result.data.text || "";
      setTextoOcr(texto);
      const datos = extraerDatos(texto); setComp(datos);
      const n = Object.values(datos).filter(Boolean).length;
      setOcrEstado(n ? `OCR listo: se detectaron ${n} de 9 datos. Revisa y corrige antes de guardar.` : "El OCR no detectó datos claros. Pega el texto del comprobante o completa los campos a mano.");
    } catch {
      setOcrEstado("No se pudo ejecutar el OCR en este navegador. Pega el texto del comprobante o completa los datos a mano.");
    }
  }
  function extraerDeTexto() {
    const d = extraerDatos(textoOcr); setComp(d);
    setOcrEstado(`Datos extraídos del texto: ${Object.values(d).filter(Boolean).length} de 9 campos.`);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError("");
    try {
      await post("/api/inscripciones", { ...form, periodo, imagenNombre, imagenData, textoOcr, ...comp, celularOrigen: ultimos4Celular(comp.celularOrigen) });
      onDone();
    } catch (err) { setError((err as Error).message); }
    setGuardando(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-5 lg:grid-cols-5">
      <section className="rounded-[1.8rem] border border-stone-200 bg-white p-6 shadow-sm lg:col-span-2">
        <h2 className="flex items-center gap-2 text-xl font-black"><Users className="text-emerald-700" /> Datos del miembro</h2>
        <p className="mt-1 text-sm text-stone-500">Se guarda en el ciclo de {nombreMes(periodo)}.</p>
        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={lbl}>Cédula del remitente *</label><input required value={form.cedulaRemitente} onChange={(e) => setF("cedulaRemitente", e.target.value)} placeholder="V-12345678" className={inp} /></div>
            <div><label className={lbl}>Cédula del remitido *</label><input required value={form.cedulaRemitido} onChange={(e) => setF("cedulaRemitido", e.target.value)} placeholder="V-87654321" className={inp} /></div>
          </div>
          <div><label className={lbl}>Nombre y apellido *</label><input required value={form.nombreApellido} onChange={(e) => setF("nombreApellido", e.target.value)} placeholder="Ej: María González" className={inp} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={lbl}>Correo electrónico *</label><input required type="email" value={form.correo} onChange={(e) => setF("correo", e.target.value)} placeholder="correo@gmail.com" className={inp} /></div>
            <div><label className={lbl}>Teléfono *</label><input required value={form.telefono} onChange={(e) => setF("telefono", e.target.value)} placeholder="0412-1234567" className={inp} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={lbl}>Parroquia *</label>
              <input required list="parroquias" value={form.parroquia} onChange={(e) => setF("parroquia", e.target.value)} placeholder="Selecciona o escribe" className={inp} />
              <datalist id="parroquias">{PARROQUIAS.map((p) => <option key={p} value={p} />)}</datalist>
            </div>
            <div>
              <label className={lbl}>Banco que usa *</label>
              <select required value={form.banco} onChange={(e) => setF("banco", e.target.value)} className={inp}>
                <option value="">Seleccionar banco…</option>{BANCOS.map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
          </div>
        </div>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
        <button disabled={guardando} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-800 py-3.5 font-black text-white hover:bg-emerald-900 disabled:opacity-60">
          <ShieldCheck className="h-5 w-5" />{guardando ? "Guardando…" : "Guardar inscripción"}
        </button>
      </section>

      <section className="rounded-[1.8rem] border border-stone-200 bg-white p-6 shadow-sm lg:col-span-3">
        <h2 className="flex items-center gap-2 text-xl font-black"><ScanText className="text-emerald-700" /> Comprobante de pago</h2>
        <p className="mt-1 text-sm text-stone-500">Sube la imagen y se leen referencia, fecha, bancos, monto y concepto. Del celular de origen <b>solo se guardan los últimos 4 dígitos</b>, también en el texto del OCR.</p>
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) procesarArchivo(f); }}
          onClick={() => fileRef.current?.click()}
          className={`mt-5 cursor-pointer rounded-3xl border-2 border-dashed p-5 text-center transition ${drag ? "border-emerald-600 bg-emerald-50" : "border-stone-300 bg-stone-50 hover:border-emerald-600"}`}
        >
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) procesarArchivo(f); }} />
          {imagenData
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={imagenData} alt="Comprobante" className="mx-auto max-h-72 rounded-2xl object-contain shadow" />
            : <><UploadCloud className="mx-auto h-12 w-12 text-emerald-700" /><p className="mt-2 font-black">Arrastra aquí el comprobante o haz clic para subirlo</p><p className="text-xs text-stone-500">Pago móvil, transferencia o depósito · JPG / PNG</p></>}
          {imagenNombre && <p className="mt-2 flex items-center justify-center gap-1 text-xs font-semibold text-stone-500"><ImageIcon className="h-3.5 w-3.5" />{imagenNombre} — clic para reemplazar</p>}
        </div>
        {ocrEstado && (
          <div role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            {ocrEstado} {ocrProgreso > 0 && ocrProgreso < 100 && <b>{ocrProgreso}%</b>}
            {ocrProgreso > 0 && ocrProgreso < 100 && <div className="mt-1 h-2 rounded-full bg-emerald-100"><div className="h-2 rounded-full bg-emerald-700" style={{ width: ocrProgreso + "%" }} /></div>}
          </div>
        )}
        <div className="mt-4">
          <label className={lbl}>Texto del comprobante (puedes pegar o corregir)</label>
          <textarea value={textoOcr} onChange={(e) => setTextoOcr(e.target.value)} rows={5} placeholder="Aquí aparecerá el texto leído del comprobante…" className={inp} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={extraerDeTexto} className="flex items-center gap-1 rounded-full bg-emerald-800 px-4 py-2 text-xs font-black text-white"><ScanText className="h-3.5 w-3.5" /> Extraer datos del texto</button>
            <button type="button" onClick={() => { setTextoOcr(TEXTO_EJEMPLO); setComp(extraerDatos(TEXTO_EJEMPLO)); }} className="flex items-center gap-1 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-black"><ClipboardPaste className="h-3.5 w-3.5" /> Probar con texto de ejemplo</button>
          </div>
        </div>
        <h3 className="mt-6 font-black">Datos del comprobante</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {CAMPOS_COMP.map(([k, t, ph]) => (
            <div key={k}>
              <label className={lbl}>{t}</label>
              <input value={comp[k]} onChange={(e) => setC(k, k === "celularOrigen" ? ultimos4Celular(e.target.value) : e.target.value)}
                placeholder={ph} inputMode={k === "celularOrigen" ? "numeric" : undefined} maxLength={k === "celularOrigen" ? 4 : undefined} className={inp} />
              {k === "celularOrigen" && <p className="mt-1 text-[11px] font-semibold text-emerald-700">Solo se guardan los últimos 4 números. Ej: 0412-1234567 → 4567</p>}
            </div>
          ))}
          <div><label className={lbl}>Banco emisor</label><select value={comp.bancoEmisor} onChange={(e) => setC("bancoEmisor", e.target.value)} className={inp}><option value="">Seleccionar…</option>{BANCOS.map((b) => <option key={b}>{b}</option>)}</select></div>
          <div><label className={lbl}>Banco receptor</label><select value={comp.bancoReceptor} onChange={(e) => setC("bancoReceptor", e.target.value)} className={inp}><option value="">Seleccionar…</option>{BANCOS.map((b) => <option key={b}>{b}</option>)}</select></div>
          <div className="sm:col-span-2">
            <label className={lbl}>Monto de la operación (Bs.) *</label>
            <input required type="number" step="0.01" min="0.01" value={comp.monto} onChange={(e) => setC("monto", e.target.value)} placeholder="850.00" className={`${inp} text-lg font-black`} />
            <p className="mt-1 text-xs text-stone-500">Suma al total recaudado cuando el comprobante sea verificado.</p>
          </div>
        </div>
      </section>
    </form>
  );
}
