import { NextRequest, NextResponse } from "next/server";
import { esPeriodo, periodoActual } from "@/lib/constants";
import { resumen } from "@/lib/ciclo";

export const dynamic = "force-dynamic";

/** Público: solo cifras agregadas, sin datos personales ni la lista de seleccionados. */
export async function GET(req: NextRequest) {
  const periodo = req.nextUrl.searchParams.get("periodo") || periodoActual();
  if (!esPeriodo(periodo)) return NextResponse.json({ error: "Periodo inválido" }, { status: 400 });
  const r = await resumen(periodo);
  return NextResponse.json({
    calc: { totalCents: r.calc.totalCents, fondoCents: r.calc.fondoCents, porPersonaCents: r.calc.porPersonaCents },
    resumen: r.resumen,
    estado: r.ciclo?.estado ?? "recaudando",
    cupos: r.seleccionados.length,
  });
}
