import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const now = () => new Date();

/** Montos siempre en céntimos (enteros) para no perder decimales. */
export const inscripciones = sqliteTable(
  "inscripciones",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    cedulaRemitente: text("cedula_remitente").notNull(),
    cedulaRemitido: text("cedula_remitido").notNull(),
    nombreApellido: text("nombre_apellido").notNull(),
    correo: text("correo").notNull(),
    telefono: text("telefono").notNull(),
    parroquia: text("parroquia").notNull(),
    banco: text("banco").notNull(),
    periodo: text("periodo").notNull(), // YYYY-MM
    imagenNombre: text("imagen_nombre"),
    textoOcr: text("texto_ocr"), // ya sanitizado: celulares enmascarados
    referencia: text("referencia").notNull(),
    fechaHora: text("fecha_hora"),
    celularOrigen: text("celular_origen"), // solo últimos 4 dígitos
    celularDestino: text("celular_destino"),
    identificacionReceptor: text("identificacion_receptor"),
    bancoEmisor: text("banco_emisor"),
    bancoReceptor: text("banco_receptor"),
    montoCents: integer("monto_cents").notNull().default(0),
    concepto: text("concepto"),
    estado: text("estado").notNull().default("pendiente"), // pendiente | verificado | rechazado
    verificadoEn: integer("verificado_en", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(now),
  },
  (t) => [
    uniqueIndex("inscripciones_referencia_uq").on(t.referencia),
    uniqueIndex("inscripciones_periodo_remitente_uq").on(t.periodo, t.cedulaRemitente),
    index("inscripciones_periodo_idx").on(t.periodo),
  ],
);

/** La imagen vive aparte para que los listados no carguen base64. */
export const comprobantes = sqliteTable("comprobantes", {
  inscripcionId: integer("inscripcion_id")
    .primaryKey()
    .references(() => inscripciones.id, { onDelete: "cascade" }),
  data: text("data").notNull(),
});

export const ciclos = sqliteTable("ciclos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  periodo: text("periodo").notNull().unique(),
  estado: text("estado").notNull().default("recaudando"), // recaudando | lista_recibida | emitido | informado
  totalCents: integer("total_cents").notNull().default(0),
  fondoCents: integer("fondo_cents").notNull().default(0),
  porPersonaCents: integer("por_persona_cents").notNull().default(0),
  listaRecibidaEn: integer("lista_recibida_en", { mode: "timestamp" }),
  emitidoEn: integer("emitido_en", { mode: "timestamp" }),
  informeEnviadoEn: integer("informe_enviado_en", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(now),
});

export const seleccionados = sqliteTable(
  "seleccionados",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    cicloId: integer("ciclo_id")
      .notNull()
      .references(() => ciclos.id, { onDelete: "cascade" }),
    inscripcionId: integer("inscripcion_id").references(() => inscripciones.id, { onDelete: "set null" }),
    nombreApellido: text("nombre_apellido").notNull(),
    cedula: text("cedula").notNull(),
    parroquia: text("parroquia"),
    banco: text("banco"),
    telefono: text("telefono"),
    correo: text("correo"),
    montoCents: integer("monto_cents").notNull().default(0),
    estadoPago: text("estado_pago").notNull().default("pendiente"), // pendiente | entregado
    posicion: integer("posicion").notNull().default(1),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(now),
  },
  (t) => [uniqueIndex("seleccionados_ciclo_cedula_uq").on(t.cicloId, t.cedula)],
);

export const informes = sqliteTable("informes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cicloId: integer("ciclo_id").references(() => ciclos.id, { onDelete: "set null" }),
  periodo: text("periodo").notNull(),
  tipo: text("tipo").notNull().default("mensual"), // mensual | diario
  fecha: text("fecha"), // YYYY-MM-DD (informes diarios, hora de Venezuela)
  destinatario: text("destinatario").notNull(),
  asunto: text("asunto").notNull(),
  contenido: text("contenido").notNull(),
  estado: text("estado").notNull().default("registrado"), // registrado | enviado
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(now),
});

/** Contador por clave para limitar intentos (login, inscripciones públicas). */
export const limites = sqliteTable("limites", {
  clave: text("clave").primaryKey(),
  cuenta: integer("cuenta").notNull().default(0),
  inicio: integer("inicio").notNull(), // segundos unix
});

/** Ajustes del sistema (p. ej. el hash de la clave del Admin cuando se cambia desde la app). */
export const ajustes = sqliteTable("ajustes", {
  clave: text("clave").primaryKey(),
  valor: text("valor").notNull(),
});
