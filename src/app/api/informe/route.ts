import { NextRequest, NextResponse } from "next/server";
import { esAdmin, noAutorizado } from "@/lib/auth";
import { esPeriodo, periodoActual } from "@/lib/constants";
import { construirInforme } from "@/lib/informe";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!(await esAdmin())) return noAutorizado();
  const periodo = req.nextUrl.searchParams.get("periodo") || periodoActual();
  if (!esPeriodo(periodo)) return NextResponse.json({ error: "Periodo inválido" }, { status: 400 });
  return NextResponse.json(await construirInforme(periodo));
}
