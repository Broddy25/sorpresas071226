import { NextRequest, NextResponse } from "next/server";
import { cronAutorizado } from "@/lib/auth";
import { periodoActual } from "@/lib/constants";
import { enviarInformeDiario } from "@/lib/informe-diario";

export const dynamic = "force-dynamic";

/** Lo llama GitHub Actions (o cualquier cron) cada día con `Authorization: Bearer CRON_SECRET`. */
export async function GET(req: NextRequest) {
  if (!cronAutorizado(req)) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ omitido: "Falta RESEND_API_KEY" });
  const periodo = periodoActual();
  const r = await enviarInformeDiario(periodo, false);
  return NextResponse.json({ periodo, ...(r.omitido ? { omitido: "Ya se envió hoy" } : { enviado: r.enviado }) });
}
