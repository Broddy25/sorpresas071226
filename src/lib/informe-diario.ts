import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { informes, inscripciones, seleccionados } from "@/db/schema";
import { CUPOS, DESTINATARIO_INFORME, fechaCaracas, fmtBs, nombreMes } from "./constants";
import { calcularReparto, obtenerCiclo } from "./ciclo";
import { enviarEmail } from "./informe";

export type DiaAvance = { fecha: string; cents: number; acumulado: number };

/** Avance del fondo mensual día por día (según la fecha de verificación, hora de Venezuela). */
export async function avanceDiario(periodo: string, ahora = new Date()) {
  const [y, m] = periodo.split("-").map(Number);
  const diasMes = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const inicio = `${periodo}-01`;
  const fin = `${periodo}-${String(diasMes).padStart(2, "0")}`;
  const hoy = fechaCaracas(ahora);
  const limite = hoy > fin ? fin : hoy < inicio ? inicio : hoy;
  const diaActual = Number(limite.slice(8));

  const rows = await db.select().from(inscripciones).where(eq(inscripciones.periodo, periodo));
  const porDia = new Map<string, number>();
  for (const r of rows.filter((x) => x.estado === "verificado")) {
    const f = fechaCaracas(r.verificadoEn ?? r.createdAt);
    const k = f < inicio ? inicio : f > limite ? limite : f;
    porDia.set(k, (porDia.get(k) ?? 0) + r.montoCents);
  }
  const dias: DiaAvance[] = [];
  let acumulado = 0;
  for (let d = 1; d <= diaActual; d++) {
    const fecha = `${periodo}-${String(d).padStart(2, "0")}`;
    const cents = porDia.get(fecha) ?? 0;
    acumulado += cents;
    dias.push({ fecha, cents, acumulado });
  }
  const reparto = calcularReparto(acumulado);
  const pendientes = rows.filter((x) => x.estado === "pendiente");
  const promedioCents = Math.round(acumulado / diaActual);
  const ciclo = await obtenerCiclo(periodo);
  const sels = ciclo ? (await db.select().from(seleccionados).where(eq(seleccionados.cicloId, ciclo.id))).length : 0;
  return {
    periodo, hoy: limite, diaActual, diasMes, dias,
    totalCents: acumulado, fondoCents: reparto.fondoCents, porPersonaCents: reparto.porPersonaCents,
    hoyCents: dias[dias.length - 1]?.cents ?? 0, ayerCents: dias[dias.length - 2]?.cents ?? 0,
    promedioCents,
    proyeccionCents: limite < fin ? promedioCents * diasMes : null, // solo si el mes sigue en curso
    verificados: rows.filter((x) => x.estado === "verificado").length,
    pendientes: pendientes.length, pendientesCents: pendientes.reduce((s, x) => s + x.montoCents, 0),
    miembros: rows.length, estadoCiclo: ciclo?.estado ?? "recaudando", seleccionados: sels,
  };
}
export type AvanceDiario = Awaited<ReturnType<typeof avanceDiario>>;

const ddmm = (f: string) => `${f.slice(8)}/${f.slice(5, 7)}`;

export async function construirInformeDiario(periodo: string) {
  const a = await avanceDiario(periodo);
  const asunto = `Avance diario del fondo — ${nombreMes(periodo)} (${ddmm(a.hoy)})`;
  const contenido = `AVANCE DIARIO DEL FONDO MENSUAL — DAR SORPRESA
Periodo: ${nombreMes(periodo)} · Día ${a.diaActual} de ${a.diasMes}
Fecha del informe: ${a.hoy.split("-").reverse().join("/")}
Destinatario: ${DESTINATARIO_INFORME}

AVANCE
- Total verificado acumulado: ${fmtBs(a.totalCents)}
- Fondo Dar Sorpresa (25%): ${fmtBs(a.fondoCents)}
- Monto base por persona (÷${CUPOS}): ${fmtBs(a.porPersonaCents)}
- Verificado hoy: ${fmtBs(a.hoyCents)} · ayer: ${fmtBs(a.ayerCents)}
- Promedio diario: ${fmtBs(a.promedioCents)}
${a.proyeccionCents !== null ? `- Proyección a fin de mes (estimación lineal, no garantizada): ${fmtBs(a.proyeccionCents)}\n` : ""}
COMPROBANTES
- Miembros inscritos: ${a.miembros}
- Verificados: ${a.verificados}
- Pendientes por verificar: ${a.pendientes} (${fmtBs(a.pendientesCents)} que aún no suman al fondo)

CICLO
- Estado: ${a.estadoCiclo} · Seleccionados cargados: ${a.seleccionados}/${CUPOS}

DETALLE POR DÍA
${a.dias.map((d) => `${ddmm(d.fecha)}  +${fmtBs(d.cents)}  → acumulado ${fmtBs(d.acumulado)}`).join("\n")}

Generado por el sistema Dar Sorpresa.`;
  return { asunto, contenido, avance: a };
}

/** Registra el informe diario y lo envía por correo si hay RESEND_API_KEY. `forzar` ignora el "ya enviado hoy". */
export async function enviarInformeDiario(periodo: string, forzar: boolean) {
  const { asunto, contenido, avance } = await construirInformeDiario(periodo);
  if (!forzar) {
    const ya = await db.select().from(informes).where(
      and(eq(informes.periodo, periodo), eq(informes.tipo, "diario"), eq(informes.fecha, avance.hoy), eq(informes.estado, "enviado")),
    );
    if (ya.length) return { omitido: true as const };
  }
  const enviado = await enviarEmail(asunto, contenido);
  const ciclo = await obtenerCiclo(periodo);
  await db.insert(informes).values({
    cicloId: ciclo?.id ?? null, periodo, tipo: "diario", fecha: avance.hoy, destinatario: DESTINATARIO_INFORME,
    asunto, contenido, estado: enviado ? "enviado" : "registrado",
  });
  return { omitido: false as const, enviado, asunto, contenido };
}

export const historialDiario = (periodo: string) =>
  db.select().from(informes).where(and(eq(informes.periodo, periodo), eq(informes.tipo, "diario"))).orderBy(desc(informes.createdAt)).limit(10);
