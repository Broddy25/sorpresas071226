import { NextRequest, NextResponse } from "next/server";
import { cerrarSesion, iniciarSesion, passwordCorrecta } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({}));
  await new Promise((r) => setTimeout(r, 500)); // frena intentos por fuerza bruta
  if (!(await passwordCorrecta(String(b.password ?? "")))) {
    return NextResponse.json({ error: "Clave incorrecta" }, { status: 401 });
  }
  await iniciarSesion();
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  await cerrarSesion();
  return NextResponse.json({ ok: true });
}
