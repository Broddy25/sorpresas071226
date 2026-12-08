import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { esAdmin, noAutorizado, PASSWORD_RE } from "@/lib/auth";

export const dynamic = "force-dynamic";

type V = { nombre: string; requerida: boolean; nota: string; valida?: (v: string) => boolean };
const VARIABLES: V[] = [
  { nombre: "TURSO_DATABASE_URL", requerida: true, nota: "URL libsql:// de tu base en Turso", valida: (v) => /^(libsql|https):\/\//.test(v) },
  { nombre: "TURSO_AUTH_TOKEN", requerida: true, nota: "Token de Turso (turso db tokens create)" },
  { nombre: "ADMIN_PASSWORD", requerida: false, nota: "Clave inicial del Admin (4 letras + 4 números). Después se cambia en Admin → Seguridad y deja de usarse", valida: (v) => PASSWORD_RE.test(v) },
  { nombre: "SESSION_SECRET", requerida: true, nota: "Mínimo 16 caracteres (openssl rand -hex 32)", valida: (v) => v.length >= 16 },
  { nombre: "CRON_SECRET", requerida: true, nota: "Autoriza al cron del informe (mismo valor en GitHub Secrets)", valida: (v) => v.length >= 16 },
  { nombre: "RESEND_API_KEY", requerida: false, nota: "Envío automático de informes por correo" },
  { nombre: "MAIL_FROM", requerida: false, nota: "Remitente verificado en Resend" },
];

/** Solo informa si cada variable está puesta y es válida. Nunca devuelve su valor. */
export async function GET() {
  if (!(await esAdmin())) return noAutorizado();
  let baseOk = true;
  try { await db.run(sql`select 1`); } catch { baseOk = false; }
  return NextResponse.json({
    entorno: process.env.VERCEL_ENV ?? "local",
    baseOk,
    variables: VARIABLES.map((v) => {
      const val = process.env[v.nombre] ?? "";
      return { nombre: v.nombre, requerida: v.requerida, nota: v.nota, configurada: val.length > 0, valida: val.length > 0 && (v.valida ? v.valida(val) : true) };
    }),
  });
}
