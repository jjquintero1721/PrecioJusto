/**
 * Esquema relacional del núcleo (ADR-0020). Las ubicaciones se guardan como lat/lon y una columna
 * `geography` generada, indexada con GiST para las consultas de cercanía (EC-07).
 */
import { sql } from 'drizzle-orm';
import {
  boolean,
  customType,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

const geography = customType<{ data: string }>({ dataType: () => 'geography(Point,4326)' });
const ubicacionGenerada = () =>
  geography('ubicacion').generatedAlwaysAs(sql`(ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography)`);
const id = () => uuid('id').primaryKey().default(sql`gen_random_uuid()`);
const creadoEn = () => timestamp('creado_en', { withTimezone: true }).notNull().defaultNow();

export const usuario = pgTable('usuario', {
  id: id(),
  seudonimo: text('seudonimo').notNull().unique(),
  correoHash: text('correo_hash').notNull().unique(),
  correoCifrado: text('correo_cifrado').notNull(),
  contrasenaHash: text('contrasena_hash').notNull(),
  rol: text('rol').notNull().default('reportante'),
  estado: text('estado').notNull().default('activo'),
  verificado: boolean('verificado').notNull().default(false),
  tokenVerificacion: text('token_verificacion'),
  huella: text('huella'),
  redPrefijo: text('red_prefijo'),
  grupoIndependencia: uuid('grupo_independencia'),
  creadoEn: creadoEn(),
});

export const consentimiento = pgTable('consentimiento', {
  id: id(),
  usuarioId: uuid('usuario_id').notNull().references(() => usuario.id, { onDelete: 'cascade' }),
  finalidad: text('finalidad').notNull(),
  versionPolitica: text('version_politica').notNull(),
  otorgadoEn: timestamp('otorgado_en', { withTimezone: true }).notNull().defaultNow(),
  revocadoEn: timestamp('revocado_en', { withTimezone: true }),
});

export const reputacion = pgTable('reputacion', {
  usuarioId: uuid('usuario_id').primaryKey().references(() => usuario.id, { onDelete: 'cascade' }),
  aceptados: integer('aceptados').notNull().default(0),
  rechazados: integer('rechazados').notNull().default(0),
  peso: doublePrecision('peso').notNull().default(0.4),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
});

export const categoria = pgTable('categoria', {
  id: id(),
  nombre: text('nombre').notNull().unique(),
  tipoVigencia: text('tipo_vigencia').notNull(),
});

export const producto = pgTable(
  'producto',
  {
    id: id(),
    categoriaId: uuid('categoria_id').notNull().references(() => categoria.id),
    nombre: text('nombre').notNull(),
    nombreNormalizado: text('nombre_normalizado').notNull(),
    marca: text('marca'),
    estado: text('estado').notNull().default('activo'),
    fusionadoEn: uuid('fusionado_en'),
    creadoPor: uuid('creado_por'),
    creadoEn: creadoEn(),
  },
  (t) => [index('producto_nombre_trgm').using('gin', sql`${t.nombreNormalizado} gin_trgm_ops`)],
);

export const presentacion = pgTable(
  'presentacion',
  {
    id: id(),
    productoId: uuid('producto_id').notNull().references(() => producto.id),
    gtin: text('gtin').unique(),
    cantidad: doublePrecision('cantidad').notNull(),
    unidad: text('unidad').notNull(),
    unidadesPorEmpaque: integer('unidades_por_empaque').notNull().default(1),
    descripcion: text('descripcion').notNull(),
  },
  (t) => [index('presentacion_producto').on(t.productoId)],
);

export const sinonimo = pgTable(
  'sinonimo',
  {
    id: id(),
    productoId: uuid('producto_id').notNull().references(() => producto.id, { onDelete: 'cascade' }),
    texto: text('texto').notNull(),
    textoNormalizado: text('texto_normalizado').notNull(),
  },
  (t) => [index('sinonimo_trgm').using('gin', sql`${t.textoNormalizado} gin_trgm_ops`)],
);

export const establecimiento = pgTable(
  'establecimiento',
  {
    id: id(),
    nombre: text('nombre').notNull(),
    nombreNormalizado: text('nombre_normalizado').notNull(),
    tipo: text('tipo').notNull(),
    direccion: text('direccion'),
    barrio: text('barrio'),
    lat: doublePrecision('lat').notNull(),
    lon: doublePrecision('lon').notNull(),
    ubicacion: ubicacionGenerada(),
    estado: text('estado').notNull().default('pendiente'),
    fusionadoEn: uuid('fusionado_en'),
    creadoPor: uuid('creado_por'),
    creadoEn: creadoEn(),
  },
  (t) => [index('establecimiento_ubicacion').using('gist', t.ubicacion)],
);

export const reportePrecio = pgTable(
  'reporte_precio',
  {
    id: id(),
    presentacionId: uuid('presentacion_id').notNull().references(() => presentacion.id),
    establecimientoId: uuid('establecimiento_id').notNull().references(() => establecimiento.id),
    usuarioId: uuid('usuario_id').references(() => usuario.id, { onDelete: 'set null' }),
    fuente: text('fuente').notNull(),
    valorCop: integer('valor_cop').notNull(),
    precioUnidad: doublePrecision('precio_unidad').notNull(),
    observadoEn: timestamp('observado_en', { withTimezone: true }).notNull(),
    recibidoEn: timestamp('recibido_en', { withTimezone: true }).notNull().defaultNow(),
    origen: text('origen').notNull().default('comunidad'),
    cercaniaVerificada: boolean('cercania_verificada').notNull().default(false),
    precision: text('precision').notNull().default('desconocida'),
    conFoto: boolean('con_foto').notNull().default(false),
    desviacion: doublePrecision('desviacion'),
    anomalo: boolean('anomalo').notNull().default(false),
    estado: text('estado').notNull().default('publicado'),
    claveIdempotencia: text('clave_idempotencia').unique(),
  },
  (t) => [
    index('reporte_par_fecha').on(t.presentacionId, t.establecimientoId, t.observadoEn),
    index('reporte_presentacion_fecha').on(t.presentacionId, t.observadoEn),
    index('reporte_usuario_fecha').on(t.usuarioId, t.recibidoEn),
  ],
);

export const votoPrecio = pgTable(
  'voto_precio',
  {
    id: id(),
    reporteId: uuid('reporte_id').notNull().references(() => reportePrecio.id),
    usuarioId: uuid('usuario_id').references(() => usuario.id, { onDelete: 'set null' }),
    fuente: text('fuente').notNull(),
    tipo: text('tipo').notNull(),
    cercaniaVerificada: boolean('cercania_verificada').notNull().default(false),
    creadoEn: creadoEn(),
  },
  (t) => [unique('voto_unico').on(t.reporteId, t.usuarioId), index('voto_reporte').on(t.reporteId)],
);

/** Proyección de lectura de la comparación (ADR-0002): una fila por presentación y establecimiento. */
export const precioVigente = pgTable(
  'precio_vigente',
  {
    presentacionId: uuid('presentacion_id').notNull().references(() => presentacion.id),
    establecimientoId: uuid('establecimiento_id').notNull().references(() => establecimiento.id),
    productoId: uuid('producto_id').notNull().references(() => producto.id),
    reporteId: uuid('reporte_id').notNull(),
    valorCop: integer('valor_cop').notNull(),
    precioUnidad: doublePrecision('precio_unidad').notNull(),
    unidadBase: text('unidad_base').notNull(),
    confianza: doublePrecision('confianza').notNull(),
    estado: text('estado').notNull(),
    fuentes: integer('fuentes').notNull(),
    confirmaciones: integer('confirmaciones').notNull(),
    observadoEn: timestamp('observado_en', { withTimezone: true }).notNull(),
    origen: text('origen').notNull(),
    enRevision: boolean('en_revision').notNull().default(false),
    enConflicto: boolean('en_conflicto').notNull().default(false),
    lat: doublePrecision('lat').notNull(),
    lon: doublePrecision('lon').notNull(),
    ubicacion: ubicacionGenerada(),
    actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.presentacionId, t.establecimientoId] }),
    index('pv_producto_estado').on(t.productoId, t.estado),
    index('pv_ubicacion').using('gist', t.ubicacion),
  ],
);

export const referenciaMayorista = pgTable(
  'referencia_mayorista',
  {
    id: id(),
    productoId: uuid('producto_id').references(() => producto.id),
    nombreSipsa: text('nombre_sipsa').notNull(),
    mercado: text('mercado').notNull(),
    fecha: text('fecha').notNull(),
    precioKg: doublePrecision('precio_kg').notNull(),
  },
  (t) => [unique('referencia_unica').on(t.nombreSipsa, t.mercado, t.fecha)],
);

export const solicitudCorreccion = pgTable('solicitud_correccion', {
  id: id(),
  establecimientoId: uuid('establecimiento_id').notNull().references(() => establecimiento.id),
  reporteId: uuid('reporte_id'),
  descripcion: text('descripcion').notNull(),
  contactoCifrado: text('contacto_cifrado').notNull(),
  contactoHash: text('contacto_hash').notNull(),
  estado: text('estado').notNull().default('abierta'),
  creadaEn: timestamp('creada_en', { withTimezone: true }).notNull().defaultNow(),
});

export const casoModeracion = pgTable(
  'caso_moderacion',
  {
    id: id(),
    tipo: text('tipo').notNull(),
    objetoTipo: text('objeto_tipo').notNull(),
    objetoId: uuid('objeto_id').notNull(),
    motivo: text('motivo').notNull(),
    prioridad: integer('prioridad').notNull(),
    estado: text('estado').notNull().default('abierto'),
    decision: text('decision'),
    nota: text('nota'),
    moderadorId: uuid('moderador_id'),
    creadoEn: creadoEn(),
    resueltoEn: timestamp('resuelto_en', { withTimezone: true }),
  },
  (t) => [index('caso_abierto').on(t.estado, t.prioridad)],
);

export const auditoria = pgTable('auditoria', {
  id: id(),
  actorId: uuid('actor_id'),
  accion: text('accion').notNull(),
  objetoTipo: text('objeto_tipo').notNull(),
  objetoId: uuid('objeto_id').notNull(),
  antes: jsonb('antes'),
  despues: jsonb('despues'),
  en: timestamp('en', { withTimezone: true }).notNull().defaultNow(),
});

/* Suscripciones prepagadas de comercios (ADR-0028 a ADR-0030). El núcleo no lee estas tablas. */

export const suscripcion = pgTable(
  'suscripcion',
  {
    id: id(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    plan: text('plan').notNull(),
    periodo: text('periodo').notNull(),
    estado: text('estado').notNull().default('pendiente_pago'),
    vigenteHasta: timestamp('vigente_hasta', { withTimezone: true }),
    canceladaEn: timestamp('cancelada_en', { withTimezone: true }),
    /** RN-C11: cobro automático del periodo siguiente con un método guardado (ADR-0031). */
    renovacionAutomatica: boolean('renovacion_automatica').notNull().default(false),
    metodoPagoId: uuid('metodo_pago_id'),
    creadoEn: creadoEn(),
  },
  (t) => [index('suscripcion_usuario').on(t.usuarioId, t.estado)],
);

export const pago = pgTable(
  'pago',
  {
    id: id(),
    suscripcionId: uuid('suscripcion_id')
      .notNull()
      .references(() => suscripcion.id, { onDelete: 'cascade' }),
    referencia: text('referencia').notNull().unique(),
    montoCentavos: integer('monto_centavos').notNull(),
    moneda: text('moneda').notNull(),
    pasarela: text('pasarela').notNull(),
    transaccionId: text('transaccion_id'),
    /** CARD, NEQUI, PSE o el método guardado usado. */
    metodo: text('metodo'),
    periodo: text('periodo'),
    automatico: boolean('automatico').notNull().default(false),
    urlPagoAsincrono: text('url_pago_asincrono'),
    estado: text('estado').notNull().default('pendiente'),
    aplicadoEn: timestamp('aplicado_en', { withTimezone: true }),
    creadoEn: creadoEn(),
  },
  (t) => [index('pago_pendiente').on(t.estado, t.creadoEn)],
);

export const eventoPago = pgTable('evento_pago', {
  id: id(),
  /** Transacción y estado: un mismo evento repetido por la pasarela se registra una sola vez (ADR-0030). */
  clave: text('clave').notNull().unique(),
  pagoId: uuid('pago_id').references(() => pago.id, { onDelete: 'cascade' }),
  carga: jsonb('carga').notNull(),
  recibidoEn: timestamp('recibido_en', { withTimezone: true }).notNull().defaultNow(),
});

/** RN-C10: métodos guardados. Solo datos para mostrarlos; la tarjeta completa la guarda la pasarela (ADR-0031). */
export const metodoPago = pgTable(
  'metodo_pago',
  {
    id: id(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    tipo: text('tipo').notNull(),
    /** Identificador de la fuente de pago en la pasarela. */
    fuenteId: text('fuente_id'),
    /** Token de Nequi mientras el titular acepta la suscripción en su aplicación. */
    tokenPendiente: text('token_pendiente'),
    estado: text('estado').notNull().default('activo'),
    marca: text('marca'),
    ultimos4: text('ultimos4'),
    telefono: text('telefono'),
    predeterminado: boolean('predeterminado').notNull().default(false),
    creadoEn: creadoEn(),
    eliminadoEn: timestamp('eliminado_en', { withTimezone: true }),
  },
  (t) => [index('metodo_pago_usuario').on(t.usuarioId)],
);

/* Módulo comercial (ADR-0024, ADR-0012, ADR-0025, ADR-0027). El núcleo lo usa solo a través de sus puertos. */

/** Reclamo de un establecimiento por una cuenta de comercio; verificado por un moderador. */
export const perfilComercio = pgTable(
  'perfil_comercio',
  {
    id: id(),
    establecimientoId: uuid('establecimiento_id')
      .notNull()
      .references(() => establecimiento.id),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    estado: text('estado').notNull().default('solicitado'),
    relacion: text('relacion').notNull(),
    evidencia: text('evidencia').notNull(),
    creadoEn: creadoEn(),
    verificadoEn: timestamp('verificado_en', { withTimezone: true }),
  },
  (t) => [index('perfil_usuario').on(t.usuarioId), index('perfil_establecimiento').on(t.establecimientoId, t.estado)],
);

export const precioOficial = pgTable(
  'precio_oficial',
  {
    id: id(),
    perfilId: uuid('perfil_id')
      .notNull()
      .references(() => perfilComercio.id, { onDelete: 'cascade' }),
    presentacionId: uuid('presentacion_id')
      .notNull()
      .references(() => presentacion.id),
    valorCop: integer('valor_cop').notNull(),
    publicadoEn: timestamp('publicado_en', { withTimezone: true }).notNull(),
    /** Última vez que el comercio confirmó que el precio sigue igual. */
    confirmadoEn: timestamp('confirmado_en', { withTimezone: true }).notNull(),
    estado: text('estado').notNull().default('vigente'),
  },
  (t) => [index('precio_oficial_par').on(t.presentacionId, t.estado), index('precio_oficial_perfil').on(t.perfilId, t.estado)],
);

export const promocion = pgTable(
  'promocion',
  {
    id: id(),
    perfilId: uuid('perfil_id')
      .notNull()
      .references(() => perfilComercio.id, { onDelete: 'cascade' }),
    presentacionId: uuid('presentacion_id')
      .notNull()
      .references(() => presentacion.id),
    tipo: text('tipo').notNull(),
    porcentaje: integer('porcentaje'),
    precioEspecialCop: integer('precio_especial_cop'),
    pague: integer('pague'),
    lleve: integer('lleve'),
    inicio: timestamp('inicio', { withTimezone: true }).notNull(),
    fin: timestamp('fin', { withTimezone: true }).notNull(),
    condiciones: text('condiciones'),
    estado: text('estado').notNull().default('activa'),
    creadoEn: creadoEn(),
  },
  (t) => [index('promocion_presentacion').on(t.presentacionId, t.estado), index('promocion_perfil').on(t.perfilId, t.estado)],
);
