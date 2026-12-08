import { NextRequest, NextResponse } from "next/server";
import { adminConfigurado, cerrarSesion, esAdmin, iniciarSesion, passwordCorrecta } from "@/lib/auth";
import { ipDe, limitar, reiniciarLimite } from "@/lib/limites";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ admin: await esAdmin(), configurado: adminConfigurado() });
}

export async function POST(req: NextRequest) {
  if (!adminConfigurado()) {
    return NextResponse.json(
      { error: "El administrador no está configurado: ADMIN_PASSWORD debe tener 4 letras y 4 números, y SESSION_SECRET al menos 16 caracteres (variables de Vercel)." },
      { status: 503 },
    );
  }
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
}

export async function DELETE() {
  await cerrarSesion();
  return NextResponse.json({ ok: true });
}
