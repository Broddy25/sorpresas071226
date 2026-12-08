import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE = "ds_session";
/** Clave de administrador: exactamente 4 letras y 4 números (8 caracteres, en cualquier orden). */
export const PASSWORD_RE = /^(?=(?:.*[A-Za-z]){4})(?=(?:.*\d){4})[A-Za-z\d]{8}$/;
export const adminConfigurado = () =>
  PASSWORD_RE.test(process.env.ADMIN_PASSWORD ?? "") && (process.env.SESSION_SECRET ?? "").length >= 16;
export function cronAutorizado(req: Request) {
  const s = process.env.CRON_SECRET;
  return !!s && req.headers.get("authorization") === `Bearer ${s}`;
}
const SIETE_DIAS = 7 * 24 * 60 * 60;
const enc = new TextEncoder();

async function hmac(data: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET es obligatorio");
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function iguales(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function passwordCorrecta(intento: string) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real || !adminConfigurado() || !PASSWORD_RE.test(intento)) return false;
  return iguales(await hmac("pw:" + intento), await hmac("pw:" + real));
}
export async function iniciarSesion() {
  const exp = Date.now() + SIETE_DIAS * 1000;
  (await cookies()).set(COOKIE, `${exp}.${await hmac(String(exp))}`, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SIETE_DIAS,
  });
}
export async function cerrarSesion() {
  (await cookies()).delete(COOKIE);
}
export async function esAdmin() {
  try {
    const v = (await cookies()).get(COOKIE)?.value;
    if (!v) return false;
    const [exp, sig] = v.split(".");
    if (!exp || !sig || Number(exp) < Date.now()) return false;
    return iguales(sig, await hmac(exp));
  } catch {
    return false;
  }
}
export const noAutorizado = () => NextResponse.json({ error: "No autorizado" }, { status: 401 });

export class HttpError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
export function manejarError(e: unknown) {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
  const msg = e instanceof Error ? e.message : "";
  if (/UNIQUE constraint/i.test(msg)) {
    const dup = /referencia/i.test(msg) ? "Esa referencia ya fue registrada." : "Esa persona ya está registrada en este periodo.";
    return NextResponse.json({ error: dup }, { status: 409 });
  }
  console.error(e);
  return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
}
