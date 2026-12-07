import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { ciclos, seleccionados } from "@/db/schema";
import { esAdmin, HttpError, manejarError, noAutorizado } from "@/lib/auth";
import { CEDULA_RE, CUPOS, esPeriodo, normCedula, periodoActual, soloDigitos } from "@/lib/constants";
import { cerrado, obtenerCiclo, obtenerOCrearCiclo, resumen } from "@/lib/ciclo";
import { enviarInforme } from "@/lib/informe";

export const dynamic = "force-dynamic";

/** Solo lectura: abrir la página no modifica la base de datos. */
export async function GET(req: NextRequest) {
  if (!(await esAdmin())) return noAutorizado();
  const periodo = req.nextUrl.searchParams.get("periodo") || periodoActual();
  if (!esPeriodo(periodo)) return NextResponse.json({ error: "Periodo inválido" }, { status: 400 });
  return NextResponse.json(await resumen(periodo));
}

type Item = { nombreApellido?: string; cedula?: string; parroquia?: string; banco?: string; telefono?: string; correo?: string; inscripcionId?: number };

export async function POST(req: NextRequest) {
  if (!(await esAdmin())) return noAutorizado();
  try {
    const b = await req.json().catch(() => { throw new HttpError("JSON inválido"); });
    const periodo = String(b.periodo ?? "");
    if (!esPeriodo(periodo)) throw new HttpError("Periodo inválido");

    switch (b.action) {
      case "add_seleccionados": {
        const ciclo = await obtenerOCrearCiclo(periodo);
        if (cerrado(ciclo.estado)) throw new HttpError("El ciclo ya fue emitido.", 409);
        const items: Item[] = Array.isArray(b.items) ? b.items : [];
        if (!items.length) throw new HttpError("No hay personas para añadir.");
        await db.transaction(async (tx) => {
          const existentes = await tx.select().from(seleccionados).where(eq(seleccionados.cicloId, ciclo.id));
          const vistas = new Set(existentes.map((e) => soloDigitos(e.cedula)));
          const nuevos: (typeof seleccionados.$inferInsert)[] = [];
          for (const it of items) {
            const cedula = normCedula(it.cedula ?? "");
            const nombre = String(it.nombreApellido ?? "").trim();
            if (!CEDULA_RE.test(cedula)) throw new HttpError(`Cédula inválida: "${it.cedula ?? ""}"`);
            if (nombre.length < 3) throw new HttpError(`Falta el nombre de ${cedula}`);
            if (vistas.has(soloDigitos(cedula))) continue; // duplicada: se omite
            vistas.add(soloDigitos(cedula));
            nuevos.push({
              cicloId: ciclo.id, inscripcionId: it.inscripcionId ?? null, nombreApellido: nombre, cedula,
              parroquia: it.parroquia || null, banco: it.banco || null, telefono: it.telefono || null, correo: it.correo || null,
              posicion: existentes.length + nuevos.length + 1,
            });
          }
          if (existentes.length + nuevos.length > CUPOS) throw new HttpError(`Solo quedan ${CUPOS - existentes.length} cupos de ${CUPOS}.`);
          if (nuevos.length) await tx.insert(seleccionados).values(nuevos);
          if (existentes.length + nuevos.length === CUPOS) {
            await tx.update(ciclos).set({ estado: "lista_recibida", listaRecibidaEn: new Date() }).where(eq(ciclos.id, ciclo.id));
          }
        });
        break;
      }
      case "remove_seleccionado": {
        const ciclo = await obtenerCiclo(periodo);
        if (!ciclo) throw new HttpError("Ciclo inexistente", 404);
        if (cerrado(ciclo.estado)) throw new HttpError("El ciclo ya fue emitido.", 409);
        await db.transaction(async (tx) => {
          await tx.delete(seleccionados).where(and(eq(seleccionados.id, Number(b.id)), eq(seleccionados.cicloId, ciclo.id)));
          const resto = await tx.select().from(seleccionados).where(eq(seleccionados.cicloId, ciclo.id)).orderBy(asc(seleccionados.posicion));
          for (let i = 0; i < resto.length; i++) await tx.update(seleccionados).set({ posicion: i + 1 }).where(eq(seleccionados.id, resto[i].id));
          if (resto.length < CUPOS) await tx.update(ciclos).set({ estado: "recaudando", listaRecibidaEn: null }).where(eq(ciclos.id, ciclo.id));
        });
        break;
      }
      case "toggle_pago": {
        const ciclo = await obtenerCiclo(periodo);
        if (!ciclo || !cerrado(ciclo.estado)) throw new HttpError("Solo se marca la entrega después de emitir.", 409);
        const [s] = await db.select().from(seleccionados).where(and(eq(seleccionados.id, Number(b.id)), eq(seleccionados.cicloId, ciclo.id)));
        if (!s) throw new HttpError("No encontrado", 404);
        await db.update(seleccionados).set({ estadoPago: s.estadoPago === "entregado" ? "pendiente" : "entregado" }).where(eq(seleccionados.id, s.id));
        break;
      }
      case "emitir": {
        const ciclo = await obtenerCiclo(periodo);
        if (!ciclo || ciclo.estado !== "lista_recibida") throw new HttpError("Primero debe estar completa la lista de 12 seleccionados.", 409);
        const r = await resumen(periodo); // el ciclo aún está abierto: cálculo en vivo
        if (r.seleccionados.length !== CUPOS) throw new HttpError(`Se necesitan exactamente ${CUPOS} seleccionados.`, 409);
        if (r.calc.fondoCents <= 0) throw new HttpError("No hay fondo verificado para repartir.", 409);
        await db.transaction(async (tx) => {
          for (const s of r.seleccionados) await tx.update(seleccionados).set({ montoCents: s.montoCents }).where(eq(seleccionados.id, s.id));
          await tx.update(ciclos).set({
            estado: "emitido", emitidoEn: new Date(),
            totalCents: r.calc.totalCents, fondoCents: r.calc.fondoCents, porPersonaCents: r.calc.porPersonaCents,
          }).where(eq(ciclos.id, ciclo.id));
        });
        break;
      }
      case "enviar_informe": {
        const ciclo = await obtenerCiclo(periodo);
        if (!ciclo || !cerrado(ciclo.estado)) throw new HttpError("El informe se genera después de emitir las sorpresas.", 409);
        const inf = await enviarInforme(periodo);
        return NextResponse.json({ ...(await resumen(periodo)), envio: inf });
      }
      default:
        throw new HttpError("Acción no válida");
    }
    return NextResponse.json(await resumen(periodo));
  } catch (e) {
    return manejarError(e);
  }
}
