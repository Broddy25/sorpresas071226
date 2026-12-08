import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { comprobantes, inscripciones } from "@/db/schema";
import { esAdmin, HttpError, manejarError, noAutorizado } from "@/lib/auth";
import { aCentimos, BANCOS, CEDULA_RE, esPeriodo, normCedula, periodoActual } from "@/lib/constants";
import { obtenerCiclo, cerrado } from "@/lib/ciclo";
import { ipDe, limitar } from "@/lib/limites";
import { sanitizarTexto, ultimos4Celular } from "@/lib/ocr-parser";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await esAdmin())) return noAutorizado();
  const periodo = req.nextUrl.searchParams.get("periodo");
  if (periodo && !esPeriodo(periodo)) return NextResponse.json({ error: "Periodo inválido" }, { status: 400 });
  const rows = periodo
    ? await db.select().from(inscripciones).where(eq(inscripciones.periodo, periodo)).orderBy(desc(inscripciones.createdAt))
    : await db.select().from(inscripciones).orderBy(desc(inscripciones.createdAt));
  return NextResponse.json(rows);
}

const txt = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);

/** Público: cualquiera puede inscribirse, con límite por IP. Solo el admin puede leer o modificar. */
export async function POST(req: NextRequest) {
  try {
    if (!(await limitar(`insc:${ipDe(req)}`, 15, 60 * 60))) throw new HttpError("Demasiadas inscripciones desde esta conexión. Intenta más tarde.", 429);
    const b = await req.json().catch(() => { throw new HttpError("JSON inválido"); });
    const periodo = b.periodo ? String(b.periodo) : periodoActual();
    if (!esPeriodo(periodo)) throw new HttpError("Periodo inválido");
    if (cerrado((await obtenerCiclo(periodo))?.estado)) throw new HttpError("El ciclo ya fue emitido; no admite más inscripciones.", 409);

    const cedulaRemitente = normCedula(b.cedulaRemitente);
    const cedulaRemitido = normCedula(b.cedulaRemitido);
    if (!CEDULA_RE.test(cedulaRemitente) || !CEDULA_RE.test(cedulaRemitido)) throw new HttpError("Las cédulas deben tener el formato V-12345678.");
    const nombreApellido = txt(b.nombreApellido, 120);
    if (nombreApellido.length < 3) throw new HttpError("Escribe el nombre y apellido.");
    const correo = txt(b.correo, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new HttpError("Correo electrónico inválido.");
    const telefono = txt(b.telefono, 20);
    if (telefono.replace(/\D/g, "").length < 10) throw new HttpError("Teléfono inválido.");
    const parroquia = txt(b.parroquia, 80);
    if (!parroquia) throw new HttpError("Indica la parroquia.");
    const banco = txt(b.banco, 80);
    if (!BANCOS.includes(banco)) throw new HttpError("Selecciona un banco de la lista.");
    const referencia = txt(b.referencia, 30);
    if (!referencia) throw new HttpError("Falta el número de referencia del comprobante.");
    const montoCents = aCentimos(b.monto);
    if (!montoCents) throw new HttpError("Indica un monto mayor que cero (ej: 850.00).");
    const imagenData = typeof b.imagenData === "string" && b.imagenData.startsWith("data:image/") ? b.imagenData : null;
    if (imagenData && imagenData.length > 1_500_000) throw new HttpError("La imagen es demasiado grande.");

    const [row] = await db.insert(inscripciones).values({
      cedulaRemitente, cedulaRemitido, nombreApellido, correo, telefono, parroquia, banco, periodo,
      imagenNombre: txt(b.imagenNombre, 120) || null,
      textoOcr: b.textoOcr ? sanitizarTexto(String(b.textoOcr)).slice(0, 4000) : null,
      referencia,
      fechaHora: txt(b.fechaHora, 60) || null,
      celularOrigen: ultimos4Celular(b.celularOrigen) || null,
      celularDestino: txt(b.celularDestino, 20) || null,
      identificacionReceptor: txt(b.identificacionReceptor, 20).toUpperCase() || null,
      bancoEmisor: txt(b.bancoEmisor, 80) || null,
      bancoReceptor: txt(b.bancoReceptor, 80) || null,
      montoCents,
      concepto: txt(b.concepto, 80) || null,
    }).returning();
    if (imagenData) await db.insert(comprobantes).values({ inscripcionId: row.id, data: imagenData });
    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    return manejarError(e);
  }
}
