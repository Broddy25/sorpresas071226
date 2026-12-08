export type Inscripcion = {
  id: number; cedulaRemitente: string; cedulaRemitido: string; nombreApellido: string; correo: string; telefono: string;
  parroquia: string; banco: string; periodo: string; imagenNombre: string | null; textoOcr: string | null;
  referencia: string; fechaHora: string | null; celularOrigen: string | null; celularDestino: string | null;
  identificacionReceptor: string | null; bancoEmisor: string | null; bancoReceptor: string | null;
  montoCents: number; concepto: string | null; estado: string; createdAt: string; imagenData?: string | null;
};
export type Seleccionado = {
  id: number; nombreApellido: string; cedula: string; parroquia: string | null; banco: string | null;
  telefono: string | null; montoCents: number; estadoPago: string; posicion: number;
};
export type CicloData = {
  ciclo: { estado: string; listaRecibidaEn: string | null; emitidoEn: string | null; informeEnviadoEn: string | null } | null;
  calc: { totalCents: number; fondoCents: number; porPersonaCents: number; restoCents: number };
  seleccionados: Seleccionado[];
  informes: { id: number; tipo: string; asunto: string; destinatario: string; estado: string; createdAt: string }[];
  resumen: { miembros: number; verificados: number; pendientes: number };
  envio?: { enviado: boolean; asunto: string; contenido: string };
};
export type PanelProps = {
  periodo: string;
  fechas: { lista: string; emision: string; informe: string };
  rows: Inscripcion[];
  data: CicloData | null;
  cargar: () => Promise<void> | void;
  setMsg: (s: string) => void;
};
export type Publico = {
  calc: { totalCents: number; fondoCents: number; porPersonaCents: number };
  resumen: { miembros: number; verificados: number; pendientes: number };
  estado: string;
  cupos: number;
};
