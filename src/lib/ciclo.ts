import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { ciclos, informes, inscripciones, seleccionados } from "@/db/schema";
import { CUPOS, PORCENTAJE_FONDO } from "./constants";

export const cerrado = (estado?: string | null) => estado === "emitido" || estado === "informado";

export type Reparto = { totalCents: number; fondoCents: number; porPersonaCents: number; restoCents: number };

/** 25% del total verificado, dividido entre 12. El resto (centavos) se reparte de a 1 entre las primeras posiciones. */
export function calcularReparto(totalCents: number): Reparto {
  const fondoCents = Math.floor((totalCents * PORCENTAJE_FONDO) / 100);
  const porPersonaCents = Math.floor(fondoCents / CUPOS);
  return { totalCents, fondoCents, porPersonaCents, restoCents: fondoCents - porPersonaCents * CUPOS };
}
export const montoPosicion = (r: Reparto, pos: number) => r.porPersonaCents + (pos <= r.restoCents ? 1 : 0);

export async function obtenerCiclo(periodo: string) {
  const [c] = await db.select().from(ciclos).where(eq(ciclos.periodo, periodo));
  return c;
}
export async function obtenerOCrearCiclo(periodo: string) {
  await db.insert(ciclos).values({ periodo }).onConflictDoNothing();
  return (await obtenerCiclo(periodo))!;
}

/** Solo lectura: no crea ni modifica nada. */
export async function resumen(periodo: string) {
  const ciclo = await obtenerCiclo(periodo);
  const rows = await db
    .select({ estado: inscripciones.estado, montoCents: inscripciones.montoCents })
    .from(inscripciones)
    .where(eq(inscripciones.periodo, periodo));
  const verificadas = rows.filter((r) => r.estado === "verificado");
  const vivo = calcularReparto(verificadas.reduce((s, r) => s + r.montoCents, 0));
  const cerr = cerrado(ciclo?.estado);
  const calc: Reparto = cerr && ciclo
    ? { totalCents: ciclo.totalCents, fondoCents: ciclo.fondoCents, porPersonaCents: ciclo.porPersonaCents, restoCents: ciclo.fondoCents - ciclo.porPersonaCents * CUPOS }
    : vivo;
  const sels = ciclo ? await db.select().from(seleccionados).where(eq(seleccionados.cicloId, ciclo.id)).orderBy(asc(seleccionados.posicion)) : [];
  const infs = ciclo ? await db.select().from(informes).where(eq(informes.periodo, periodo)).orderBy(desc(informes.createdAt)) : [];
  return {
    ciclo: ciclo ?? null,
    calc,
    seleccionados: sels.map((s) => ({ ...s, montoCents: cerr ? s.montoCents : montoPosicion(calc, s.posicion) })),
    informes: infs,
    resumen: { miembros: rows.length, verificados: verificadas.length, pendientes: rows.filter((r) => r.estado === "pendiente").length },
  };
}
