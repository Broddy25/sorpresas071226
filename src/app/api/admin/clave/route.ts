import { NextRequest, NextResponse } from "next/server";
import { CLAVES_OBVIAS, esAdmin, guardarClave, HttpError, manejarError, noAutorizado, passwordCorrecta, PASSWORD_RE } from "@/lib/auth";
import { ipDe, limitar, reiniciarLimite } from "@/lib/limites";

export const dynamic = "force-dynamic";

/** Cambiar la clave del Admin desde la app. Se guarda cifrada (PBKDF2) en la base de datos. */
export async function POST(req: NextRequest) {
  if (!(await esAdmin())) return noAutorizado();
  try {
    const clave = `clave:${ipDe(req)}`;
    if (!(await limitar(clave, 5, 15 * 60))) throw new HttpError("Demasiados intentos. Espera 15 minutos.", 429);
    const b = await req.json().catch(() => ({}));
    const actual = String(b.actual ?? "");
    const nueva = String(b.nueva ?? "");
    if (!(await passwordCorrecta(actual))) throw new HttpError("La clave actual no es correcta.", 403);
    if (!PASSWORD_RE.test(nueva)) throw new HttpError("La nueva clave debe tener exactamente 4 letras y 4 números (8 caracteres).");
    if (nueva === actual) throw new HttpError("La nueva clave debe ser distinta a la actual.");
    if (CLAVES_OBVIAS.includes(nueva.toUpperCase())) throw new HttpError("Esa clave es demasiado obvia. Elige otra combinación.");
    await guardarClave(nueva);
    await reiniciarLimite(clave);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return manejarError(e);
  }
}
