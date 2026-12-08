import { eq } from "drizzle-orm";
import { db } from "@/db";
import { ciclos, informes, inscripciones } from "@/db/schema";
import { DESTINATARIO_INFORME, fmtBs, nombreMes, periodoFechas } from "./constants";
import { obtenerCiclo, resumen } from "./ciclo";

export async function construirInforme(periodo: string) {
  const r = await resumen(periodo);
  const fechas = periodoFechas(periodo);
  const verificadas = (await db.select().from(inscripciones).where(eq(inscripciones.periodo, periodo))).filter((i) => i.estado === "verificado");
  const lineas = r.seleccionados.map(
    (s, i) => `${String(i + 1).padStart(2, "0")}. ${s.nombreApellido} — ${s.cedula} — ${s.parroquia ?? ""} — ${s.banco ?? ""} — ${fmtBs(s.montoCents)} — ${s.estadoPago}`,
  );
  const detalle = verificadas.map(
    (i) => `- ${i.nombreApellido} | Ref. ${i.referencia} | ${i.bancoEmisor || i.banco} → ${i.bancoReceptor ?? ""} | ${fmtBs(i.montoCents)} | ${i.concepto ?? ""}`,
  );
  const asunto = `Informe Dar Sorpresa — ${nombreMes(periodo)}`;
  const contenido = `INFORME MENSUAL — DAR SORPRESA
Periodo: ${nombreMes(periodo)}
Fecha del informe: ${fechas.informe} (día 2)
Destinatario: ${DESTINATARIO_INFORME}

RESUMEN DEL CICLO
- Miembros inscritos: ${r.resumen.miembros}
- Comprobantes verificados: ${r.resumen.verificados}
- Total recaudado verificado: ${fmtBs(r.calc.totalCents)}
- Fondo Dar Sorpresa (25%): ${fmtBs(r.calc.fondoCents)}
- Monto base por persona (12 seleccionados): ${fmtBs(r.calc.porPersonaCents)}
- Lista recibida: ${fechas.lista} (día 28)
- Sorpresas emitidas: ${r.ciclo?.emitidoEn ? fechas.emision + " (día 1)" : "pendiente"}

LAS 12 PERSONAS SELECCIONADAS
${lineas.join("\n") || "(Aún no se ha cargado la lista del día 28)"}

DETALLE DE COMPROBANTES VERIFICADOS
${detalle.join("\n") || "(Sin comprobantes verificados)"}

Generado por el sistema Dar Sorpresa.`;
  return { asunto, contenido };
}

export async function enviarEmail(asunto: string, texto: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.MAIL_FROM ?? "Dar Sorpresa <onboarding@resend.dev>",
      to: [DESTINATARIO_INFORME],
      subject: asunto,
      text: texto,
    }),
  });
  if (!res.ok) console.error("Resend:", res.status, await res.text());
  return res.ok;
}

/** Registra el informe; lo envía por correo si hay RESEND_API_KEY. */
export async function enviarInforme(periodo: string) {
  const ciclo = await obtenerCiclo(periodo);
  if (!ciclo) throw new Error("Ciclo inexistente");
  const { asunto, contenido } = await construirInforme(periodo);
  const enviado = await enviarEmail(asunto, contenido);
  await db.insert(informes).values({
    cicloId: ciclo.id, periodo, destinatario: DESTINATARIO_INFORME, asunto, contenido, estado: enviado ? "enviado" : "registrado",
  });
  await db.update(ciclos).set({ estado: "informado", informeEnviadoEn: new Date() }).where(eq(ciclos.id, ciclo.id));
  return { enviado, asunto, contenido };
}
