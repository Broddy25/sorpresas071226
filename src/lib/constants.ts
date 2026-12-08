export const BANCOS = [
  "Banco de Venezuela","Banesco","Banco Mercantil","BBVA Provincial","Bancamiga","Banco Nacional de Crédito (BNC)",
  "Banco del Tesoro","Banco Exterior","Bancaribe","Banco Fondo Común (BFC)","Venezolano de Crédito","Banplus",
  "Banco Bicentenario","Banco Plaza","Banco Activo","Banco Sofitasa","100% Banco","Banco Agrícola de Venezuela","Mi Banco","Otro",
];
export const PARROQUIAS = [
  "Altagracia","Antímano","Candelaria","Caricuao","Catedral","Coche","El Junquito","El Paraíso","El Recreo","El Valle",
  "La Pastora","La Vega","Macarao","San Agustín","San Bernardino","San José","San Juan","San Pedro","Santa Rosalía","Sucre (Catia)",
  "23 de Enero","Santa Teresa","Chacao","Baruta — Nuestra Señora del Rosario","El Hatillo","Petare","La Dolorita","Leoncio Martínez",
  "Mariches","Caucagüita","Otra parroquia",
];

export const DESTINATARIO_INFORME = "lochitaclub@gmail.com";
export const CUPOS = 12;
export const PORCENTAJE_FONDO = 25;
export const TZ = "America/Caracas";
export const ESTADOS_INSCRIPCION = ["pendiente", "verificado", "rechazado"] as const;

/** Periodo (YYYY-MM) según la hora de Venezuela, no la del servidor. */
export function periodoActual(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit" }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value;
  return `${get("year")}-${get("month")}`;
}
export function periodoAnterior(periodo: string) {
  const [y, m] = periodo.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
export const esPeriodo = (p: unknown): p is string => typeof p === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(p);

export function nombreMes(periodo: string) {
  const [y, m] = periodo.split("-").map(Number);
  const meses = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  return `${meses[(m || 1) - 1]} ${y}`;
}
export function periodoFechas(periodo: string) {
  const [y, m] = periodo.split("-").map(Number);
  const f = (d: Date) => d.toLocaleDateString("es-VE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return {
    lista: f(new Date(Date.UTC(y, m - 1, 28, 12))),
    emision: f(new Date(Date.UTC(y, m, 1, 12))),
    informe: f(new Date(Date.UTC(y, m, 2, 12))),
  };
}

/** Céntimos -> "Bs. 1.250,50" */
export function fmtBs(cents: number) {
  return new Intl.NumberFormat("es-VE", { style: "currency", currency: "VES" }).format((cents || 0) / 100);
}
/** "850.00" -> 85000. Devuelve null si no es un monto válido. */
export function aCentimos(v: unknown): number | null {
  const s = String(v ?? "").trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

export const CEDULA_RE = /^[VEJPG]-\d{6,9}$/;
export function normCedula(s: string) {
  return String(s ?? "").trim().toUpperCase().replace(/\s+/g, "").replace(/^([VEJPG])-?/, "$1-");
}
export const soloDigitos = (s: string) => String(s ?? "").replace(/\D/g, "");

/** Fecha (YYYY-MM-DD) según la hora de Venezuela. */
export const fechaCaracas = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
