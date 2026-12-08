import { NextRequest, NextResponse } from "next/server";
import { claveEsInicial, cerrarSesion, esAdmin, estadoAdmin, iniciarSesion, manejarError, passwordCorrecta } from "@/lib/auth";
import { ipDe, limitar, reiniciarLimite } from "@/lib/limites";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const admin = await esAdmin();
    return NextResponse.json({
      admin,
      configurado: (await estadoAdmin()).ok,
      claveInicial: admin ? await claveEsInicial() : false, // solo se revela a quien ya es admin
    });
  } catch {
    return NextResponse.json({ admin: false, configurado: false, claveInicial: false });
  }
}

export async function POST(req: NextRequest) {
  try {
    const st = await estadoAdmin();
    if (!st.ok) return NextResponse.json({ error: st.motivo }, { status: 503 });
    const clave = `login:${ipDe(req)}`;
    if (!(await limitar(clave, 5, 15 * 60))) {
      return NextResponse.json({ error: "Demasiados intentos. Espera 15 minutos." }, { status: 429 });
    }
    const b = await req.json().catch(() => ({}));
    await new Promise((r) => setTimeout(r, 500));
    if (!(await passwordCorrecta(String(b.password ?? "")))) {
      return NextResponse.json({ error: "Clave incorrecta (4 letras y 4 números)." }, { status: 401 });
    }
    await reiniciarLimite(clave);
    await iniciarSesion();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return manejarError(e);
  }
}

export async function DELETE() {
  await cerrarSesion();
  return NextResponse.json({ ok: true });
}
