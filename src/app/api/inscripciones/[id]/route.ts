import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { comprobantes, inscripciones } from "@/db/schema";
import { esAdmin, HttpError, manejarError, noAutorizado } from "@/lib/auth";
import { aCentimos, ESTADOS_INSCRIPCION } from "@/lib/constants";
import { cerrado, obtenerCiclo } from "@/lib/ciclo";
import { ultimos4Celular } from "@/lib/ocr-parser";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

async function cargar(ctx: Ctx) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) throw new HttpError("Id inválido");
  const [row] = await db.select().from(inscripciones).where(eq(inscripciones.id, id));
  if (!row) throw new HttpError("No encontrada", 404);
  return row;
}
async function exigirAbierto(periodo: string) {
  if (cerrado((await obtenerCiclo(periodo))?.estado)) throw new HttpError("El ciclo ya fue emitido; no se puede modificar.", 409);
}

export async function GET(_: NextRequest, ctx: Ctx) {
  if (!(await esAdmin())) return noAutorizado();
  try {
    const row = await cargar(ctx);
    const [img] = await db.select().from(comprobantes).where(eq(comprobantes.inscripcionId, row.id));
    return NextResponse.json({ ...row, imagenData: img?.data ?? null });
  } catch (e) { return manejarError(e); }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  if (!(await esAdmin())) return noAutorizado();
  try {
    const row = await cargar(ctx);
    await exigirAbierto(row.periodo);
    const b = await req.json().catch(() => { throw new HttpError("JSON inválido"); });
    const set: Partial<typeof inscripciones.$inferInsert> = {};
    if ("estado" in b) {
      if (!(ESTADOS_INSCRIPCION as readonly string[]).includes(b.estado)) throw new HttpError("Estado inválido");
      set.estado = b.estado;
      if (b.estado === "verificado" && row.estado !== "verificado") set.verificadoEn = new Date();
      if (b.estado !== "verificado") set.verificadoEn = null;
    }
    if ("monto" in b) {
      const c = aCentimos(b.monto);
      if (!c) throw new HttpError("Monto inválido");
      set.montoCents = c;
    }
    if ("referencia" in b && !String(b.referencia ?? "").trim()) throw new HttpError("La referencia no puede quedar vacía.");
    if ("celularOrigen" in b) set.celularOrigen = ultimos4Celular(b.celularOrigen) || null;
    for (const k of ["referencia", "fechaHora", "celularDestino", "identificacionReceptor", "bancoEmisor", "bancoReceptor", "concepto"] as const) {
      if (k in b) (set as Record<string, unknown>)[k] = String(b[k] ?? "").trim().slice(0, 200) || null;
    }
    if (!Object.keys(set).length) return NextResponse.json(row);
    const [upd] = await db.update(inscripciones).set(set).where(eq(inscripciones.id, row.id)).returning();
    return NextResponse.json(upd);
  } catch (e) { return manejarError(e); }
}

export async function DELETE(_: NextRequest, ctx: Ctx) {
  if (!(await esAdmin())) return noAutorizado();
  try {
    const row = await cargar(ctx);
    await exigirAbierto(row.periodo);
    await db.delete(comprobantes).where(eq(comprobantes.inscripcionId, row.id));
    await db.delete(inscripciones).where(eq(inscripciones.id, row.id));
    return NextResponse.json({ ok: true });
  } catch (e) { return manejarError(e); }
}
