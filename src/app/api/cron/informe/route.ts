import { NextRequest, NextResponse } from "next/server";
import { cerrado, obtenerCiclo } from "@/lib/ciclo";
import { periodoActual, periodoAnterior } from "@/lib/constants";
import { enviarInforme } from "@/lib/informe";

export const dynamic = "force-dynamic";

/** Vercel Cron: el día 2 de cada mes envía el informe del mes anterior. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (!process.env.RESEND_API_KEY) return NextResponse.json({ omitido: "Falta RESEND_API_KEY" });
  const periodo = periodoAnterior(periodoActual());
  const ciclo = await obtenerCiclo(periodo);
  if (!ciclo || ciclo.estado !== "emitido") return NextResponse.json({ omitido: `Ciclo ${periodo} no está en estado emitido` });
  const r = await enviarInforme(periodo);
  return NextResponse.json({ periodo, enviado: r.enviado });
}
