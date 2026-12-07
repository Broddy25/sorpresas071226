export type DatosComprobante = {
  referencia: string; fechaHora: string; celularOrigen: string; celularDestino: string;
  identificacionReceptor: string; bancoEmisor: string; bancoReceptor: string; monto: string; concepto: string;
};
export const vacio: DatosComprobante = {
  referencia: "", fechaHora: "", celularOrigen: "", celularDestino: "",
  identificacionReceptor: "", bancoEmisor: "", bancoReceptor: "", monto: "", concepto: "",
};

/** Del celular de origen solo se toman / guardan los últimos 4 dígitos. */
export function ultimos4Celular(valor?: string | null): string {
  return String(valor ?? "").replace(/\D/g, "").slice(-4);
}

/** Enmascara cualquier celular venezolano del texto OCR antes de guardarlo. */
export function sanitizarTexto(texto: string): string {
  return String(texto ?? "").replace(/\b04\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/g, (m) => "****" + m.replace(/\D/g, "").slice(-4));
}

const BANCOS_KEYS: [RegExp, string][] = [
  [/venezuela/i, "Banco de Venezuela"], [/banesco/i, "Banesco"], [/mercantil/i, "Banco Mercantil"], [/provincial|bbva/i, "BBVA Provincial"],
  [/bancamiga/i, "Bancamiga"], [/\bbnc\b|nacional de cr[eé]dito/i, "Banco Nacional de Crédito (BNC)"], [/tesoro/i, "Banco del Tesoro"],
  [/exterior/i, "Banco Exterior"], [/bancaribe/i, "Bancaribe"], [/fondo com[uú]n|\bbfc\b/i, "Banco Fondo Común (BFC)"],
  [/venezolano de cr[eé]dito/i, "Venezolano de Crédito"], [/banplus/i, "Banplus"], [/bicentenario/i, "Banco Bicentenario"],
  [/banco plaza/i, "Banco Plaza"], [/banco activo/i, "Banco Activo"],
];
const bancoDe = (t: string) => { for (const [re, n] of BANCOS_KEYS) if (re.test(t)) return n; return ""; };
function buscar(texto: string, patrones: RegExp[]) {
  for (const p of patrones) { const m = texto.match(p); if (m) return (m[1] || m[0]).trim().replace(/\s+/g, " "); }
  return "";
}

export function extraerDatos(textoRaw: string): DatosComprobante {
  const texto = (textoRaw || "").replace(/\r/g, "");
  const lineas = texto.split("\n").map((l) => l.trim()).filter(Boolean);

  let referencia = buscar(texto, [
    /referencia[:\s#]*([0-9]{6,20})/i, /ref\.?[:\s#]*([0-9]{6,20})/i,
    /n[°ºo.]*\s*de\s*operaci[oó]n[:\s#]*([0-9]{6,20})/i, /operaci[oó]n[:\s#]*([0-9]{6,20})/i,
  ]);
  if (!referencia) {
    // Respaldo: número largo que NO sea un celular (04xx…) ni una cédula.
    const cand = [...texto.matchAll(/\b\d{10,18}\b/g)].map((m) => m[0]).find((n) => !/^04\d{9}$/.test(n));
    if (cand) referencia = cand;
  }

  const fechaHora = buscar(texto, [
    /(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\s*(?:a las\s*)?\d{1,2}:\d{2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?)/i,
    /(\d{1,2}\s+de\s+\w+\s+de\s+\d{4}[^\n]{0,20}?\d{1,2}:\d{2}[^\n]{0,10})/i,
    /fecha[:\s]*([^\n]{6,30})/i,
  ]);

  const telefonos = [...texto.matchAll(/\b(04\d{2}[\s-]?\d{3}[\s-]?\d{4}|04\d{9})\b/g)].map((m) => m[1].replace(/[\s-]/g, ""));
  const uniq = [...new Set(telefonos)];
  let celularOrigen = buscar(texto, [
    /(?:origen|desde|emisor|remitente|ordenante)[:\s]*?(04\d{2}[\s-]?\d{7})/i,
    /(?:tel[eé]fono|celular)\s*(?:origen)?[:\s]*?(04\d{2}[\s-]?\d{7})/i,
  ]);
  let celularDestino = buscar(texto, [/(?:destino|para|receptor|beneficiario|destinatario)[:\s]*?(04\d{2}[\s-]?\d{7})/i]);
  celularOrigen = celularOrigen.replace(/[\s-]/g, ""); celularDestino = celularDestino.replace(/[\s-]/g, "");
  if (!celularOrigen && uniq[0]) celularOrigen = uniq[0];
  if (!celularDestino && uniq[1]) celularDestino = uniq[1];
  celularOrigen = ultimos4Celular(celularOrigen);

  const identificacionReceptor = buscar(texto, [
    /(?:identificaci[oó]n|c[eé]dula|documento)[^\n]{0,25}?([VEJPGvejpg][-\s]?\d{6,9})/i, /\b([VEJ]-?\d{7,8})\b/,
  ]);

  let bancoEmisor = "", bancoReceptor = "";
  for (const l of lineas) {
    if (/emisor|origen|desde|ordenante/i.test(l) && bancoDe(l)) bancoEmisor = bancoEmisor || bancoDe(l);
    if (/receptor|destino|beneficiario|destinatario/i.test(l) && bancoDe(l)) bancoReceptor = bancoReceptor || bancoDe(l);
  }
  const enTexto = BANCOS_KEYS.filter(([re]) => re.test(texto)).map(([, n]) => n);
  if (!bancoEmisor && enTexto[0]) bancoEmisor = enTexto[0];
  if (!bancoReceptor && enTexto[1]) bancoReceptor = enTexto[1];

  const montoRaw = buscar(texto, [
    /(?:monto|total|importe)[:\s]*(?:Bs\.?|VES)?\s*([\d.]{1,12},\d{2})/i,
    /(?:Bs\.?|VES)\s*([\d.]{1,12},\d{2})/i,
    /(?:monto|total)[:\s]*(?:Bs\.?|VES)?\s*(\d{1,9}(?:\.\d{1,2})?)/i,
  ]);
  const monto = montoRaw ? (montoRaw.includes(",") ? montoRaw.replace(/\./g, "").replace(",", ".") : montoRaw) : "";

  let concepto = buscar(texto, [/concepto[:\s]*([^\n]{3,80})/i, /motivo[:\s]*([^\n]{3,80})/i, /descripci[oó]n[:\s]*([^\n]{3,80})/i]);
  if (concepto) concepto = concepto.replace(/\s{2,}/g, " ").slice(0, 80);

  return { referencia, fechaHora, celularOrigen, celularDestino, identificacionReceptor: identificacionReceptor.toUpperCase(), bancoEmisor, bancoReceptor, monto, concepto };
}

export const TEXTO_EJEMPLO = `Pago Móvil — Banco de Venezuela
Referencia: 000123456789
Fecha: 15/06/2026 10:32 AM
Teléfono origen: 0412-1234567
Teléfono destino: 0414-7654321
Identificación receptor: V-12345678
Banco emisor: Banco de Venezuela
Banco receptor: Banesco
Monto: Bs. 850,00
Concepto: Aporte Dar Sorpresa junio`;
