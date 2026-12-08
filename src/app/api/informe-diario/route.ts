import { NextRequest, NextResponse } from "next/server";
import { esAdmin, manejarError, noAutorizado } from "@/lib/auth";
import { esPeriodo, periodoActual } from "@/lib/constants";
import { construirInformeDiario, enviarInformeDiario, historialDiario } from "@/lib/informe-diario";

export const dynamic = "force-dynamic";

const periodoDe = (v: string | null) => (v && esPeriodo(v) ? v : v ? null : periodoActual());

export async function GET(req: NextRequest) {
  if (!(await esAdmin())) return noAutorizado();
  const periodo = periodoDe(req.nextUrl.searchParams.get("periodo"));
  if (!periodo) return NextResponse.json({ error: "Periodo inválido" }, { status: 400 });
  const r = await construirInformeDiario(periodo);
  return NextResponse.json({ ...r, historial: await historialDiario(periodo) });
}

/** Botón "Informe diario": genera, registra y envía (o devuelve el texto para abrir el correo). */
export async function POST(req: NextRequest) {
  if (!(await esAdmin())) return noAutorizado();
  try {
    const b = await req.json().catch(() => ({}));
    const periodo = periodoDe(b.periodo ? String(b.periodo) : null);
    if (!periodo) return NextResponse.json({ error: "Periodo inválido" }, { status: 400 });
    return NextResponse.json(await enviarInformeDiario(periodo, true));
  } catch (e) {
    return manejarError(e);
  }
}
