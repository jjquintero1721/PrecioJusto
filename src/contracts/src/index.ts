/**
 * Contratos de la API v1 (ADR-0005). Los mismos esquemas validan las entradas en la API, tipan el
 * cliente de la PWA y generan el documento OpenAPI 3.1.
 */
import { z } from 'zod';

export const UnidadSchema = z.enum(['g', 'kg', 'lb_co', 'lb', 'ml', 'cc', 'L', 'und', 'docena']);
export const EstadoPrecioSchema = z.enum(['vigente', 'advertencia', 'pendiente', 'no_vigente']);
/** `oficial`: publicado por un comercio verificado (ADR-0012). */
export const OrigenSchema = z.enum(['comunidad', 'referencia', 'sintetico', 'oficial']);
export const TipoEstablecimientoSchema = z.enum(['tienda', 'minimercado', 'supermercado', 'plaza', 'otro']);
export const CriterioSchema = z.enum(['precio_unidad', 'distancia', 'precio_desplazamiento']);

const Latitud = z.coerce.number().min(-90).max(90);
const Longitud = z.coerce.number().min(-180).max(180);

export const PuntoSchema = z.object({ lat: Latitud, lon: Longitud });

export const PresentacionSchema = z.object({
  id: z.uuid(),
  gtin: z.string().nullable(),
  cantidad: z.number(),
  unidad: UnidadSchema,
  unidadesPorEmpaque: z.number().int(),
  descripcion: z.string(),
});

export const ProductoSchema = z.object({
  id: z.uuid(),
  nombre: z.string(),
  marca: z.string().nullable(),
  categoria: z.string(),
  tipoVigencia: z.enum(['fresco', 'empacado']),
  estado: z.enum(['activo', 'pendiente']),
  presentaciones: z.array(PresentacionSchema),
});

/** Catálogo completo para la búsqueda sin conexión (EC-10). */
export const CatalogoCompletoSchema = z.object({
  generadoEn: z.string(),
  items: z.array(ProductoSchema.extend({ sinonimos: z.array(z.string()) })),
});

export const EstablecimientoSchema = z.object({
  id: z.uuid(),
  nombre: z.string(),
  tipo: TipoEstablecimientoSchema,
  direccion: z.string().nullable(),
  barrio: z.string().nullable(),
  ubicacion: PuntoSchema,
  estado: z.enum(['activo', 'pendiente']),
});

export const PropuestaEstablecimientoSchema = z.object({
  nombre: z.string().trim().min(2).max(100),
  tipo: TipoEstablecimientoSchema,
  direccion: z.string().trim().max(150).optional(),
  barrio: z.string().trim().max(80).optional(),
  ubicacion: PuntoSchema,
});

export const PropuestaProductoSchema = z.object({
  nombre: z.string().trim().min(2).max(120),
  marca: z.string().trim().max(60).optional(),
  categoriaId: z.uuid(),
  gtin: z.string().regex(/^[0-9]{8,14}$/).optional(),
  cantidad: z.number().positive(),
  unidad: UnidadSchema,
  unidadesPorEmpaque: z.number().int().positive().default(1),
});

export const NuevoReporteSchema = z.object({
  presentacionId: z.uuid(),
  establecimientoId: z.uuid(),
  valorCop: z.number().int().min(50).max(5_000_000),
  observadoEn: z.iso.datetime({ offset: true }),
  cercaniaVerificada: z.boolean().default(false),
  precisionUbicacion: z.enum(['alta', 'media', 'baja', 'desconocida']).default('desconocida'),
  conFoto: z.boolean().default(false),
});

export const ResultadoReporteSchema = z.object({
  reporteId: z.uuid(),
  estado: EstadoPrecioSchema,
  confianza: z.number(),
  fuentes: z.number().int(),
  precioUnidad: z.number(),
  unidadBase: z.enum(['kg', 'L', 'und']),
  anomalo: z.boolean(),
  mensaje: z.string(),
});

export const VotoSchema = z.object({
  tipo: z.enum(['confirma', 'refuta']),
  cercaniaVerificada: z.boolean().default(false),
});

export const PrecioComparadoSchema = z.object({
  reporteId: z.uuid(),
  establecimiento: EstablecimientoSchema,
  presentacion: PresentacionSchema,
  valorCop: z.number().int(),
  precioUnidad: z.number(),
  unidadBase: z.enum(['kg', 'L', 'und']),
  estado: EstadoPrecioSchema,
  confianza: z.number(),
  fuentes: z.number().int(),
  confirmaciones: z.number().int(),
  observadoEn: z.string(),
  origen: OrigenSchema,
  explicacion: z.string(),
  distanciaM: z.number().nullable(),
  /** Descuento directo del comercio aplicado al precio por unidad, solo si el usuario lo pidió (ADR-0025). */
  promocionAplicada: z
    .object({ descripcion: z.string(), valorRegularCop: z.number().int(), valorConPromocionCop: z.number().int() })
    .nullable()
    .default(null),
});

/** RN-C12: las promociones viajan aparte de los resultados y siempre identificadas como del comercio. */
export const PromocionComparadaSchema = z.object({
  id: z.uuid(),
  establecimiento: z.object({ id: z.uuid(), nombre: z.string() }),
  presentacion: z.object({ id: z.uuid(), descripcion: z.string() }),
  tipo: z.enum(['descuento_porcentual', 'precio_especial', 'pague_lleve']),
  descripcion: z.string(),
  precioRegularCop: z.number().int().nullable(),
  precioConPromocionCop: z.number().int().nullable(),
  condiciones: z.string().nullable(),
  fin: z.string(),
  etiqueta: z.literal('Promoción publicada por el comercio'),
});

export const ComparacionSchema = z.object({
  criterio: z.object({ codigo: CriterioSchema, descripcion: z.string() }),
  items: z.array(PrecioComparadoSchema),
  referenciaMayorista: z
    .object({ precioKg: z.number(), mercado: z.string(), fecha: z.string(), fuente: z.string() })
    .nullable(),
  promociones: z.array(PromocionComparadaSchema).default([]),
});

export const ConsultaComparacionSchema = z
  .object({
    producto: z.uuid().optional(),
    presentacion: z.uuid().optional(),
    orden: CriterioSchema.default('precio_unidad'),
    tarifaKm: z.coerce.number().int().min(0).max(20_000).default(0),
    lat: Latitud.optional(),
    lon: Longitud.optional(),
    radio: z.coerce.number().int().min(100).max(10_000).default(2000),
    incluirAdvertencia: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
    /** Criterio declarado opcional: considerar descuentos directos vigentes de los comercios (ADR-0025). */
    descuentosDirectos: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
  })
  .refine((q) => q.producto || q.presentacion, { message: 'Indique producto o presentacion' })
  .refine((q) => (q.lat === undefined) === (q.lon === undefined), { message: 'lat y lon van juntos' });

/** Canasta comparada (ADR-0033, ADR-0034): la lista viaja en la consulta y el servidor no la guarda. */
export const CriterioCanastaSchema = z.enum(['disponibles', 'total']);

export const ConsultaCanastaSchema = z
  .object({
    items: z
      .array(z.object({ producto: z.uuid(), cantidad: z.number().positive().max(100) }))
      .min(1)
      .max(20)
      .refine((xs) => new Set(xs.map((x) => x.producto)).size === xs.length, { message: 'Cada producto aparece una sola vez' }),
    orden: CriterioCanastaSchema.default('disponibles'),
    lat: Latitud.optional(),
    lon: Longitud.optional(),
    radio: z.number().int().min(100).max(10_000).default(2000),
    incluirAdvertencia: z.boolean().default(true),
  })
  .refine((q) => (q.lat === undefined) === (q.lon === undefined), { message: 'lat y lon van juntos' });

export const LineaCanastaSchema = z.object({
  productoId: z.uuid(),
  presentacion: PresentacionSchema,
  cantidad: z.number(),
  precioUnidad: z.number(),
  subtotalCop: z.number().int(),
  estado: EstadoPrecioSchema,
  origen: OrigenSchema,
});

export const CanastaComparadaSchema = z.object({
  criterio: z.object({ codigo: CriterioCanastaSchema, descripcion: z.string() }),
  productos: z.array(z.object({ id: z.uuid(), nombre: z.string(), unidadBase: z.enum(['kg', 'L', 'und']), cantidad: z.number() })),
  resultados: z.array(
    z.object({
      establecimiento: EstablecimientoSchema,
      totalCop: z.number().int(),
      disponibles: z.number().int(),
      /** RN-K03: productos sin precio vigente en el establecimiento; nunca suman al total. */
      faltantes: z.array(z.uuid()),
      lineas: z.array(LineaCanastaSchema),
      distanciaM: z.number().nullable(),
    }),
  ),
  /** ADR-0034: las promociones no cambian el total; se muestran aparte. */
  promociones: z.array(PromocionComparadaSchema),
});

export const ConsultaProductosSchema = z.object({
  q: z.string().trim().min(2).max(80),
  limite: z.coerce.number().int().min(1).max(50).default(20),
});

export const ConsultaEstablecimientosSchema = z.object({
  lat: Latitud.optional(),
  lon: Longitud.optional(),
  radio: z.coerce.number().int().min(100).max(10_000).default(2000),
  limite: z.coerce.number().int().min(1).max(200).default(100),
});

export const DenunciaSchema = z.object({
  tipoObjeto: z.enum(['reporte', 'establecimiento', 'producto']),
  objetoId: z.uuid(),
  motivo: z.enum(['valor_erroneo', 'producto_erroneo', 'establecimiento_erroneo', 'duplicado', 'spam', 'otro']),
  detalle: z.string().max(500).optional(),
});

export const CorreccionSchema = z.object({
  establecimientoId: z.uuid(),
  reporteId: z.uuid().optional(),
  descripcion: z.string().trim().min(5).max(1000),
  contacto: z.string().trim().min(5).max(120),
});

export const DecisionModeracionSchema = z.object({
  /** `verificar` y `rechazar` resuelven reclamos de comercio (ADR-0027). */
  accion: z.enum(['ocultar', 'restaurar', 'fusionar', 'suspender_cuenta', 'descartar', 'verificar', 'rechazar']),
  destinoId: z.uuid().optional(),
  nota: z.string().max(500).optional(),
});

export const RegistroSchema = z.object({
  correo: z.email(),
  contrasena: z.string().min(10).max(128),
  seudonimo: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[\p{L}\p{N}_.-]+$/u),
  autorizaciones: z.object({
    tratamientoDatos: z.literal(true),
    comunicaciones: z.boolean().default(false),
    versionPolitica: z.string().min(1),
  }),
  /** Una cuenta de comercio puede reclamar establecimientos (módulo comercial). */
  tipoCuenta: z.enum(['reportante', 'comercio']).default('reportante'),
});

/** RF-19, derecho de rectificación (Ley 1581): cambiar el seudónimo o el correo. */
export const RectificacionSchema = z
  .object({
    seudonimo: RegistroSchema.shape.seudonimo.optional(),
    correo: z.email().optional(),
  })
  .refine((d) => d.seudonimo !== undefined || d.correo !== undefined, { message: 'Indique el seudónimo o el correo' });

/** RF-19, revocatoria: la autorización de comunicaciones se puede otorgar o revocar en cualquier momento. */
export const AutorizacionComunicacionesSchema = z.object({ otorgar: z.boolean() });

export const SesionSchema = z.object({ correo: z.email(), contrasena: z.string().min(1) });

/* Módulo comercial: reclamo de establecimientos, precios oficiales y promociones (ADR-0012, ADR-0024, ADR-0025, ADR-0027). */

export const ReclamoSchema = z.object({
  establecimientoId: z.uuid(),
  relacion: z.enum(['propietario', 'administrador']),
  /** Descripción de la prueba que el moderador revisará (RUT, cámara de comercio o factura de servicios). */
  evidencia: z.string().trim().min(10).max(500),
});

export const PerfilComercioSchema = z.object({
  id: z.uuid(),
  establecimiento: z.object({ id: z.uuid(), nombre: z.string(), barrio: z.string().nullable(), direccion: z.string().nullable() }),
  estado: z.enum(['solicitado', 'verificado', 'rechazado']),
  /** RN-C08: un establecimiento por encima del límite del plan queda en solo lectura. */
  soloLectura: z.boolean(),
  preciosOficiales: z.number().int(),
  promocionesActivas: z.number().int(),
  creadoEn: z.string(),
  verificadoEn: z.string().nullable(),
});

export const PrecioOficialEntradaSchema = z.object({ presentacionId: z.uuid(), valorCop: z.number().int().min(50).max(5_000_000) });

export const PrecioOficialSchema = z.object({
  id: z.uuid(),
  presentacion: z.object({ id: z.uuid(), descripcion: z.string(), productoId: z.uuid() }),
  valorCop: z.number().int(),
  publicadoEn: z.string(),
  confirmadoEn: z.string(),
});

export const SigueIgualSchema = z.object({ presentacionIds: z.array(z.uuid()).max(500).optional() });

/** Carga masiva: líneas «GTIN o identificador de presentación; valor en pesos». */
export const CargaCsvSchema = z.object({ contenido: z.string().min(1).max(200_000) });

export const ResultadoCargaSchema = z.object({
  publicados: z.number().int(),
  errores: z.array(z.object({ linea: z.number().int(), texto: z.string(), motivo: z.string() })),
});

const VigenciaPromocion = { presentacionId: z.uuid(), inicio: z.iso.datetime({ offset: true }), fin: z.iso.datetime({ offset: true }), condiciones: z.string().trim().max(300).optional() };

export const NuevaPromocionSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('descuento_porcentual'), porcentaje: z.number().int(), ...VigenciaPromocion }),
  z.object({ tipo: z.literal('precio_especial'), precioEspecialCop: z.number().int(), ...VigenciaPromocion }),
  z.object({ tipo: z.literal('pague_lleve'), pague: z.number().int(), lleve: z.number().int(), ...VigenciaPromocion }),
]);

export const PromocionSchema = z.object({
  id: z.uuid(),
  presentacion: z.object({ id: z.uuid(), descripcion: z.string() }),
  tipo: z.enum(['descuento_porcentual', 'precio_especial', 'pague_lleve']),
  descripcion: z.string(),
  inicio: z.string(),
  fin: z.string(),
  condiciones: z.string().nullable(),
  /** `pausada`: supera el límite del plan vigente (RN-C08). */
  estado: z.enum(['programada', 'activa', 'pausada', 'vencida', 'retirada']),
});

/* Planes y suscripciones de comercios (ADR-0028 a ADR-0030). */

export const PlanSchema = z.enum(['esencial', 'comercio', 'multisede']);
export const PeriodoSchema = z.enum(['mensual', 'anual']);

export const PlanCatalogoSchema = z.object({
  plan: PlanSchema,
  nombre: z.string(),
  establecimientos: z.number().int(),
  promocionesPorEstablecimiento: z.number().int(),
  precio: z.object({ mensual: z.number().int(), anual: z.number().int() }),
});

const Aceptacion = z.object({
  /** Tokens de aceptación de Wompi: términos de uso y autorización de datos personales, aceptados por el titular. */
  tokenAceptacion: z.string().min(1),
  tokenDatosPersonales: z.string().min(1),
});

/** Cómo se paga: tarjeta nueva (token de la pasarela), método guardado, Nequi o PSE (ADR-0031). */
export const PagoSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('CARD'),
    token: z.string().min(5).max(200),
    marca: z.enum(['VISA', 'MASTERCARD', 'AMEX', 'OTRA']),
    ultimos4: z.string().regex(/^\d{4}$/),
    guardar: z.boolean().default(false),
  }),
  z.object({ tipo: z.literal('GUARDADO'), metodoId: z.uuid() }),
  z.object({ tipo: z.literal('NEQUI'), telefono: z.string().regex(/^3\d{9}$/) }),
  z.object({
    tipo: z.literal('PSE'),
    tipoPersona: z.union([z.literal(0), z.literal(1)]),
    tipoDocumento: z.enum(['CC', 'NIT']),
    documento: z.string().regex(/^\d{5,15}$/),
    banco: z.string().min(1).max(20),
    nombre: z.string().trim().min(3).max(80),
    telefono: z.string().regex(/^3\d{9}$/),
  }),
]);

export const NuevaSuscripcionSchema = z.object({
  plan: z.enum(['comercio', 'multisede']),
  periodo: PeriodoSchema,
  pago: PagoSchema,
  renovacionAutomatica: z.boolean().default(false),
  aceptacion: Aceptacion,
});

export const EstadoPagoSchema = z.object({
  referencia: z.string(),
  estado: z.enum(['pendiente', 'aprobado', 'rechazado', 'abandonado']),
  /** PSE: dirección del banco a la que hay que llevar al titular. */
  urlPagoAsincrono: z.string().nullable(),
});

export const MetodoPagoSchema = z.object({
  id: z.uuid(),
  tipo: z.enum(['CARD', 'NEQUI']),
  etiqueta: z.string(),
  marca: z.string().nullable(),
  ultimos4: z.string().nullable(),
  telefono: z.string().nullable(),
  estado: z.enum(['activo', 'pendiente']),
  predeterminado: z.boolean(),
  creadoEn: z.string(),
});

export const NuevoMetodoPagoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('CARD'), token: z.string().min(5).max(200), marca: z.enum(['VISA', 'MASTERCARD', 'AMEX', 'OTRA']), ultimos4: z.string().regex(/^\d{4}$/), aceptacion: Aceptacion }),
  z.object({ tipo: z.literal('NEQUI'), telefono: z.string().regex(/^3\d{9}$/), aceptacion: Aceptacion }),
]);

export const RenovacionSchema = z.object({ automatica: z.boolean(), metodoId: z.uuid().optional() });

export const ConfiguracionPagoSchema = z.object({
  pasarela: z.enum(['simulada', 'wompi']),
  llavePublica: z.string(),
  /** Base de la API de la pasarela para tokenizar tarjetas desde el navegador. */
  urlTokenizacion: z.string(),
  terminos: z.object({ tokenAceptacion: z.string(), enlaceAceptacion: z.string(), tokenDatosPersonales: z.string(), enlaceDatosPersonales: z.string() }),
});

export const PagoHistorialSchema = z.object({
  referencia: z.string(),
  plan: PlanSchema,
  periodo: PeriodoSchema,
  metodo: z.string().nullable(),
  automatico: z.boolean(),
  montoCentavos: z.number().int(),
  moneda: z.string(),
  estado: z.enum(['pendiente', 'aprobado', 'rechazado', 'abandonado']),
  creadoEn: z.string(),
});

export const MiSuscripcionSchema = z.object({
  planVigente: PlanSchema,
  limites: z.object({ establecimientos: z.number().int(), promocionesPorEstablecimiento: z.number().int() }),
  suscripcion: z
    .object({
      id: z.uuid(),
      plan: PlanSchema,
      periodo: PeriodoSchema,
      estado: z.enum(['pendiente_pago', 'activa', 'cancelada', 'vencida']),
      vigenteHasta: z.string().nullable(),
      renovacionAutomatica: z.boolean(),
      metodoPagoId: z.uuid().nullable(),
    })
    .nullable(),
  pasarela: z.enum(['simulada', 'wompi']),
});

/** Evento de la pasarela con el formato de Wompi (`transaction.updated`), firmado con un checksum SHA-256. */
export const EventoPagoSchema = z.object({
  event: z.string(),
  data: z.record(z.string(), z.unknown()),
  timestamp: z.number(),
  signature: z.object({ properties: z.array(z.string()), checksum: z.string() }),
});

export const ProblemaSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  errores: z.array(z.object({ campo: z.string(), mensaje: z.string() })).optional(),
});

export type Unidad = z.infer<typeof UnidadSchema>;
export type EstadoPrecio = z.infer<typeof EstadoPrecioSchema>;
export type Producto = z.infer<typeof ProductoSchema>;
export type Presentacion = z.infer<typeof PresentacionSchema>;
export type Establecimiento = z.infer<typeof EstablecimientoSchema>;
export type PropuestaEstablecimiento = z.infer<typeof PropuestaEstablecimientoSchema>;
export type PropuestaProducto = z.infer<typeof PropuestaProductoSchema>;
export type NuevoReporte = z.infer<typeof NuevoReporteSchema>;
export type NuevoReporteEntrada = z.input<typeof NuevoReporteSchema>;
export type ResultadoReporte = z.infer<typeof ResultadoReporteSchema>;
export type PrecioComparado = z.infer<typeof PrecioComparadoSchema>;
export type Comparacion = z.infer<typeof ComparacionSchema>;
export type ConsultaComparacion = z.infer<typeof ConsultaComparacionSchema>;
export type Denuncia = z.infer<typeof DenunciaSchema>;
export type Correccion = z.infer<typeof CorreccionSchema>;
export type DecisionModeracion = z.infer<typeof DecisionModeracionSchema>;
export type Registro = z.infer<typeof RegistroSchema>;
export type Problema = z.infer<typeof ProblemaSchema>;
export type Plan = z.infer<typeof PlanSchema>;
export type Periodo = z.infer<typeof PeriodoSchema>;
export type PlanCatalogo = z.infer<typeof PlanCatalogoSchema>;
export type NuevaSuscripcion = z.infer<typeof NuevaSuscripcionSchema>;
export type Pago = z.infer<typeof PagoSchema>;
export type EstadoPago = z.infer<typeof EstadoPagoSchema>;
export type MetodoPago = z.infer<typeof MetodoPagoSchema>;
export type NuevoMetodoPago = z.infer<typeof NuevoMetodoPagoSchema>;
export type Renovacion = z.infer<typeof RenovacionSchema>;
export type ConfiguracionPago = z.infer<typeof ConfiguracionPagoSchema>;
export type PagoHistorial = z.infer<typeof PagoHistorialSchema>;
export type MiSuscripcion = z.infer<typeof MiSuscripcionSchema>;
export type EventoPago = z.infer<typeof EventoPagoSchema>;
export type PromocionComparada = z.infer<typeof PromocionComparadaSchema>;
export type Reclamo = z.infer<typeof ReclamoSchema>;
export type PerfilComercio = z.infer<typeof PerfilComercioSchema>;
export type PrecioOficialEntrada = z.infer<typeof PrecioOficialEntradaSchema>;
export type PrecioOficial = z.infer<typeof PrecioOficialSchema>;
export type ResultadoCarga = z.infer<typeof ResultadoCargaSchema>;
export type NuevaPromocion = z.infer<typeof NuevaPromocionSchema>;
export type PromocionComercio = z.infer<typeof PromocionSchema>;
export type CatalogoCompleto = z.infer<typeof CatalogoCompletoSchema>;
export type Rectificacion = z.infer<typeof RectificacionSchema>;
export type ConsultaCanasta = z.infer<typeof ConsultaCanastaSchema>;
export type CanastaComparada = z.infer<typeof CanastaComparadaSchema>;
export type CriterioCanastaContrato = z.infer<typeof CriterioCanastaSchema>;
