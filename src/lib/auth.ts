import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { ajustes } from "@/db/schema";

const COOKIE = "ds_session";
const SIETE_DIAS = 7 * 24 * 60 * 60;
const enc = new TextEncoder();

/** Clave del Admin: exactamente 4 letras y 4 números (8 caracteres, en cualquier orden). */
export const PASSWORD_RE = /^(?=(?:.*[A-Za-z]){4})(?=(?:.*\d){4})[A-Za-z\d]{8}$/;
/** Claves demasiado obvias: no se aceptan al cambiar la clave. */
export const CLAVES_OBVIAS = ["ABCD1234", "1234ABCD", "ABCD4321", "4321ABCD", "QWER1234", "1234QWER", "AAAA1111", "ASDF1234"];

const hex = (u: Uint8Array) => Array.from(u).map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (h) => parseInt(h, 16));

export function cronAutorizado(req: Request) {
  const s = process.env.CRON_SECRET;
  return !!s && req.headers.get("authorization") === `Bearer ${s}`;
}

async function hmac(data: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET es obligatorio");
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data))));
}
function iguales(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function derivar(pw: string, salt: Uint8Array) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: 100_000 }, k, 256);
  return hex(new Uint8Array(bits));
}

/**
 * Clave inicial = variable ADMIN_PASSWORD (en Vercel: ABCD1234 al empezar).
 * Solo en desarrollo local, sin la variable, se usa ABCD1234. En producción nunca hay clave por defecto.
 */
export function claveInicial(): string | null {
  const v = process.env.ADMIN_PASSWORD ?? "";
  if (PASSWORD_RE.test(v)) return v;
  return process.env.NODE_ENV === "production" ? null : "ABCD1234";
}

/** Hash guardado cuando el admin cambia su clave desde la app. Si la base falla, lanza error (no se cae a la clave inicial). */
async function leerHash() {
  const [r] = await db.select().from(ajustes).where(eq(ajustes.clave, "admin_pw"));
  return r?.valor as string | undefined;
}
export const claveEsInicial = async () => !(await leerHash());

export async function guardarClave(nueva: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const valor = `${hex(salt)}:${await derivar(nueva, salt)}`;
  await db.insert(ajustes).values({ clave: "admin_pw", valor }).onConflictDoUpdate({ target: ajustes.clave, set: { valor } });
}

export async function passwordCorrecta(intento: string) {
  if (!PASSWORD_RE.test(intento)) return false;
  const guardado = await leerHash();
  if (guardado) {
    const [salt, hash] = guardado.split(":");
    return iguales(await derivar(intento, fromHex(salt)), hash);
  }
  const ini = claveInicial();
  if (!ini) return false;
  return iguales(await hmac("pw:" + intento), await hmac("pw:" + ini));
}

export async function estadoAdmin(): Promise<{ ok: boolean; motivo?: string }> {
  if ((process.env.SESSION_SECRET ?? "").length < 16) return { ok: false, motivo: "Falta SESSION_SECRET (mínimo 16 caracteres) en las variables de Vercel." };
  if (!(await leerHash()) && !claveInicial()) return { ok: false, motivo: "Define ADMIN_PASSWORD (4 letras y 4 números) en las variables de Vercel." };
  return { ok: true };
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
