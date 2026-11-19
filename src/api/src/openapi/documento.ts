/**
 * Documento OpenAPI 3.1 generado a partir de los esquemas Zod del contrato (ADR-0005). Es la fuente del
 * archivo docs/api/openapi.json y se valida en las pruebas de contrato.
 */
import * as C from '@pj/contracts';
import { z, type ZodType } from 'zod';

interface Ruta {
  metodo: 'get' | 'post' | 'delete';
  ruta: string;
  resumen: string;
  etiqueta: string;
  consulta?: ZodType;
  cuerpo?: ZodType;
  respuesta?: { codigo: number; esquema?: ZodType; descripcion: string };
  seguridad?: boolean;
  parametros?: Array<{ nombre: string; en: 'path' | 'header'; descripcion: string }>;
  errores?: number[];
}

const Lista = <T extends ZodType>(item: T) => z.object({ items: z.array(item) });

export const RUTAS: Ruta[] = [
  { metodo: 'get', ruta: '/productos', resumen: 'Buscar productos por nombre, sinónimo o GTIN (RF-01)', etiqueta: 'catalogo', consulta: C.ConsultaProductosSchema, respuesta: { codigo: 200, esquema: Lista(C.ProductoSchema), descripcion: 'Productos' } },
  { metodo: 'get', ruta: '/catalogo', resumen: 'Catálogo activo completo con sinónimos, para buscar sin conexión (EC-10)', etiqueta: 'catalogo', respuesta: { codigo: 200, esquema: C.CatalogoCompletoSchema, descripcion: 'Productos activos con presentaciones y sinónimos' }, errores: [] },
  { metodo: 'get', ruta: '/categorias', resumen: 'Listar categorías', etiqueta: 'catalogo', respuesta: { codigo: 200, descripcion: 'Categorías' } },
  { metodo: 'post', ruta: '/productos/propuestas', resumen: 'Proponer un producto (RF-11); 409 si hay duplicados probables', etiqueta: 'catalogo', cuerpo: C.PropuestaProductoSchema, respuesta: { codigo: 201, esquema: C.ProductoSchema, descripcion: 'Creado pendiente de moderación' }, seguridad: true, errores: [400, 401, 403, 409] },
  { metodo: 'get', ruta: '/establecimientos', resumen: 'Directorio por cercanía (RF-08)', etiqueta: 'establecimientos', consulta: C.ConsultaEstablecimientosSchema, respuesta: { codigo: 200, esquema: Lista(C.EstablecimientoSchema), descripcion: 'Establecimientos' } },
  { metodo: 'get', ruta: '/establecimientos/{id}', resumen: 'Ficha del establecimiento', etiqueta: 'establecimientos', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID' }], respuesta: { codigo: 200, esquema: C.EstablecimientoSchema, descripcion: 'Establecimiento' }, errores: [404] },
  { metodo: 'post', ruta: '/establecimientos', resumen: 'Proponer establecimiento (RF-09, RN-10); 409 con candidatos a menos de 75 m', etiqueta: 'establecimientos', cuerpo: C.PropuestaEstablecimientoSchema, respuesta: { codigo: 201, esquema: C.EstablecimientoSchema, descripcion: 'Creado' }, seguridad: true, errores: [400, 401, 403, 409] },
  { metodo: 'get', ruta: '/comparaciones', resumen: 'Comparar precios con criterio de orden declarado (RF-02, RF-03, RN-12)', etiqueta: 'comparacion', consulta: C.ConsultaComparacionSchema, respuesta: { codigo: 200, esquema: C.ComparacionSchema, descripcion: 'Resultados ordenados solo por el criterio declarado' }, errores: [400] },
  { metodo: 'post', ruta: '/canastas/comparacion', resumen: 'Comparar una canasta de hasta 20 productos por establecimiento (anexo 1, A1); no se guarda', etiqueta: 'canasta', cuerpo: C.ConsultaCanastaSchema, respuesta: { codigo: 200, esquema: C.CanastaComparadaSchema, descripcion: 'Totales por establecimiento, faltantes señalados y orden declarado' }, errores: [400, 422] },
  { metodo: 'get', ruta: '/comparaciones/cercanos', resumen: 'Cercanos con mejor precio (RF-10); la ubicación no se persiste', etiqueta: 'comparacion', consulta: C.ConsultaComparacionSchema, respuesta: { codigo: 200, esquema: C.ComparacionSchema, descripcion: 'Resultados con distancia' }, errores: [400] },
  { metodo: 'get', ruta: '/presentaciones/{id}/historial', resumen: 'Historial de precios (RF-18)', etiqueta: 'comparacion', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID de la presentación' }], respuesta: { codigo: 200, descripcion: 'Serie histórica' } },
  { metodo: 'post', ruta: '/reportes', resumen: 'Registrar un precio (RF-04, RF-05)', etiqueta: 'reportes', cuerpo: C.NuevoReporteSchema, parametros: [{ nombre: 'Idempotency-Key', en: 'header', descripcion: 'UUID generado por el cliente; los reintentos devuelven el resultado original (200)' }], respuesta: { codigo: 201, esquema: C.ResultadoReporteSchema, descripcion: 'Reporte aceptado' }, seguridad: true, errores: [400, 401, 403, 422, 429] },
  { metodo: 'post', ruta: '/reportes/{id}/votos', resumen: 'Confirmar o refutar un precio (RF-06)', etiqueta: 'reportes', cuerpo: C.VotoSchema, parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID del reporte' }], respuesta: { codigo: 201, descripcion: 'Voto registrado' }, seguridad: true, errores: [401, 403, 404, 409, 429] },
  { metodo: 'post', ruta: '/denuncias', resumen: 'Denunciar contenido dudoso (RF-13)', etiqueta: 'moderacion', cuerpo: C.DenunciaSchema, respuesta: { codigo: 202, descripcion: 'Denuncia recibida' } },
  { metodo: 'post', ruta: '/correcciones', resumen: 'Solicitud de corrección de un comercio, con o sin cuenta (RF-16)', etiqueta: 'moderacion', cuerpo: C.CorreccionSchema, respuesta: { codigo: 202, descripcion: 'El precio queda «en revisión»' }, errores: [404, 429] },
  { metodo: 'get', ruta: '/comercio/perfiles', resumen: 'Establecimientos reclamados por la cuenta, con su estado y uso del plan (RF-C01, RF-C11)', etiqueta: 'comercial', respuesta: { codigo: 200, esquema: Lista(C.PerfilComercioSchema), descripcion: 'Perfiles' }, seguridad: true, errores: [401, 403] },
  { metodo: 'post', ruta: '/comercio/reclamos', resumen: 'Reclamar un establecimiento; lo verifica un moderador (RF-C01, ADR-0027)', etiqueta: 'comercial', cuerpo: C.ReclamoSchema, respuesta: { codigo: 201, descripcion: 'Reclamo creado y caso de moderación abierto' }, seguridad: true, errores: [400, 401, 403, 404, 409] },
  { metodo: 'get', ruta: '/comercio/perfiles/{id}/precios', resumen: 'Precios oficiales vigentes del establecimiento', etiqueta: 'comercial', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID' }], respuesta: { codigo: 200, esquema: Lista(C.PrecioOficialSchema), descripcion: 'Precios oficiales' }, seguridad: true, errores: [401, 403, 404] },
  { metodo: 'post', ruta: '/comercio/perfiles/{id}/precios', resumen: 'Publicar o cambiar un precio oficial; la comparación lo refleja de inmediato (RF-C02, EC-02)', etiqueta: 'comercial', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID' }], cuerpo: C.PrecioOficialEntradaSchema, respuesta: { codigo: 204, descripcion: 'Publicado' }, seguridad: true, errores: [400, 401, 403, 404] },
  { metodo: 'post', ruta: '/comercio/perfiles/{id}/precios/sigue-igual', resumen: 'Confirmar que los precios oficiales siguen igual (RF-C02)', etiqueta: 'comercial', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID' }], cuerpo: C.SigueIgualSchema, respuesta: { codigo: 200, descripcion: 'Precios confirmados' }, seguridad: true, errores: [401, 403, 404] },
  { metodo: 'post', ruta: '/comercio/perfiles/{id}/precios/csv', resumen: 'Carga masiva de precios oficiales por archivo (RF-C02)', etiqueta: 'comercial', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID' }], cuerpo: C.CargaCsvSchema, respuesta: { codigo: 200, esquema: C.ResultadoCargaSchema, descripcion: 'Resultado por línea' }, seguridad: true, errores: [400, 401, 403, 404] },
  { metodo: 'get', ruta: '/comercio/perfiles/{id}/promociones', resumen: 'Promociones del establecimiento con su estado (RF-C03, RN-C08)', etiqueta: 'comercial', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID' }], respuesta: { codigo: 200, esquema: Lista(C.PromocionSchema), descripcion: 'Promociones' }, seguridad: true, errores: [401, 403, 404] },
  { metodo: 'post', ruta: '/comercio/perfiles/{id}/promociones', resumen: 'Publicar una promoción con reglas y vigencia (RF-C03, RN-C01 a RN-C04)', etiqueta: 'comercial', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID' }], cuerpo: C.NuevaPromocionSchema, respuesta: { codigo: 201, descripcion: 'Promoción creada' }, seguridad: true, errores: [400, 401, 403, 404, 409, 422] },
  { metodo: 'post', ruta: '/comercio/promociones/{id}/retiro', resumen: 'Retirar una promoción', etiqueta: 'comercial', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID' }], respuesta: { codigo: 204, descripcion: 'Retirada' }, seguridad: true, errores: [401, 403, 404] },
  { metodo: 'get', ruta: '/planes', resumen: 'Planes de comercio con precios y límites (RF-C08)', etiqueta: 'suscripciones', respuesta: { codigo: 200, esquema: Lista(C.PlanCatalogoSchema), descripcion: 'Catálogo de planes' }, errores: [404] },
  { metodo: 'get', ruta: '/pagos/configuracion', resumen: 'Llave pública, dirección de tokenización y términos de la pasarela (ADR-0031)', etiqueta: 'suscripciones', respuesta: { codigo: 200, esquema: C.ConfiguracionPagoSchema, descripcion: 'Configuración del checkout' }, seguridad: true, errores: [401, 403, 503] },
  { metodo: 'get', ruta: '/pagos/bancos-pse', resumen: 'Bancos disponibles para PSE', etiqueta: 'suscripciones', respuesta: { codigo: 200, descripcion: 'Bancos' }, seguridad: true, errores: [401, 403, 503] },
  { metodo: 'get', ruta: '/suscripciones/mia', resumen: 'Plan vigente, límites y renovación de la cuenta de comercio (RF-C10)', etiqueta: 'suscripciones', respuesta: { codigo: 200, esquema: C.MiSuscripcionSchema, descripcion: 'Suscripción' }, seguridad: true, errores: [401, 403] },
  { metodo: 'post', ruta: '/suscripciones', resumen: 'Pagar un periodo con tarjeta, método guardado, Nequi o PSE; el monto lo fija el servidor (RF-C09)', etiqueta: 'suscripciones', cuerpo: C.NuevaSuscripcionSchema, respuesta: { codigo: 201, esquema: C.EstadoPagoSchema, descripcion: 'Estado del pago' }, seguridad: true, errores: [400, 401, 403, 409, 422, 503] },
  { metodo: 'post', ruta: '/suscripciones/cancelacion', resumen: 'Cancelar la renovación; los beneficios siguen hasta la fecha de fin (RF-C10)', etiqueta: 'suscripciones', respuesta: { codigo: 204, descripcion: 'Cancelada' }, seguridad: true, errores: [401, 403, 404, 422] },
  { metodo: 'post', ruta: '/suscripciones/renovacion', resumen: 'Activar o desactivar la renovación automática (RF-C13)', etiqueta: 'suscripciones', cuerpo: C.RenovacionSchema, respuesta: { codigo: 204, descripcion: 'Configurada' }, seguridad: true, errores: [401, 403, 409, 422] },
  { metodo: 'get', ruta: '/metodos-pago', resumen: 'Métodos de pago guardados (RF-C12)', etiqueta: 'suscripciones', respuesta: { codigo: 200, esquema: Lista(C.MetodoPagoSchema), descripcion: 'Métodos' }, seguridad: true, errores: [401, 403] },
  { metodo: 'post', ruta: '/metodos-pago', resumen: 'Guardar una tarjeta (token de la pasarela) o una cuenta Nequi (RF-C12)', etiqueta: 'suscripciones', cuerpo: C.NuevoMetodoPagoSchema, respuesta: { codigo: 201, esquema: C.MetodoPagoSchema, descripcion: 'Método guardado' }, seguridad: true, errores: [400, 401, 403, 409, 422, 503] },
  { metodo: 'post', ruta: '/metodos-pago/{id}/predeterminado', resumen: 'Marcar un método como predeterminado', etiqueta: 'suscripciones', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID' }], respuesta: { codigo: 204, descripcion: 'Actualizado' }, seguridad: true, errores: [401, 403, 404] },
  { metodo: 'delete', ruta: '/metodos-pago/{id}', resumen: 'Eliminar un método guardado', etiqueta: 'suscripciones', parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID' }], respuesta: { codigo: 204, descripcion: 'Eliminado' }, seguridad: true, errores: [401, 403, 404] },
  { metodo: 'get', ruta: '/pagos', resumen: 'Historial de pagos por páginas', etiqueta: 'suscripciones', respuesta: { codigo: 200, descripcion: 'Pagos y total' }, seguridad: true, errores: [401, 403] },
  { metodo: 'get', ruta: '/pagos/{referencia}', resumen: 'Estado de un pago; si sigue pendiente se consulta a la pasarela', etiqueta: 'suscripciones', parametros: [{ nombre: 'referencia', en: 'path', descripcion: 'Referencia del pago' }], respuesta: { codigo: 200, esquema: C.EstadoPagoSchema, descripcion: 'Estado' }, seguridad: true, errores: [401, 403, 404] },
  { metodo: 'post', ruta: '/pagos/eventos', resumen: 'Evento firmado de la pasarela de pagos (ADR-0030)', etiqueta: 'suscripciones', cuerpo: C.EventoPagoSchema, respuesta: { codigo: 200, descripcion: 'Evento procesado o ignorado sin efectos' }, errores: [400, 401] },
  { metodo: 'get', ruta: '/moderacion/casos', resumen: 'Cola priorizada de casos (RF-14)', etiqueta: 'moderacion', respuesta: { codigo: 200, descripcion: 'Casos con contexto' }, seguridad: true, errores: [401, 403] },
  { metodo: 'post', ruta: '/moderacion/casos/{id}/decision', resumen: 'Decidir un caso; «descartar» un alta nueva la acepta (auditado)', etiqueta: 'moderacion', cuerpo: C.DecisionModeracionSchema, parametros: [{ nombre: 'id', en: 'path', descripcion: 'UUID del caso' }], respuesta: { codigo: 201, descripcion: 'Decisión aplicada' }, seguridad: true, errores: [401, 403, 404, 409, 422] },
  { metodo: 'post', ruta: '/auth/registro', resumen: 'Crear cuenta con seudónimo y autorización de datos (RF-12, RF-19)', etiqueta: 'identidad', cuerpo: C.RegistroSchema, respuesta: { codigo: 201, descripcion: 'Cuenta creada' }, errores: [400, 409] },
  { metodo: 'post', ruta: '/auth/sesion', resumen: 'Iniciar sesión (token de 15 min y cookie de renovación)', etiqueta: 'identidad', cuerpo: C.SesionSchema, respuesta: { codigo: 200, descripcion: 'Sesión iniciada' }, errores: [401, 403] },
  { metodo: 'post', ruta: '/auth/renovar', resumen: 'Renovar el token de acceso', etiqueta: 'identidad', respuesta: { codigo: 200, descripcion: 'Nuevo token' }, errores: [401] },
  { metodo: 'get', ruta: '/me/aportes', resumen: 'Impacto privado de los aportes (RF-15)', etiqueta: 'identidad', respuesta: { codigo: 200, descripcion: 'Resumen' }, seguridad: true },
  { metodo: 'get', ruta: '/me/datos', resumen: 'Consulta de datos personales (Ley 1581)', etiqueta: 'identidad', respuesta: { codigo: 200, descripcion: 'Datos del titular' }, seguridad: true },
  { metodo: 'post', ruta: '/me/datos/rectificacion', resumen: 'Rectificar el seudónimo o el correo (RF-19, Ley 1581)', etiqueta: 'identidad', cuerpo: C.RectificacionSchema, respuesta: { codigo: 200, esquema: z.object({ seudonimo: z.string(), correo: z.string() }), descripcion: 'Datos actualizados' }, seguridad: true, errores: [400, 401, 409] },
  { metodo: 'post', ruta: '/me/autorizaciones/comunicaciones', resumen: 'Otorgar o revocar la autorización de comunicaciones (RF-19)', etiqueta: 'identidad', cuerpo: C.AutorizacionComunicacionesSchema, respuesta: { codigo: 204, descripcion: 'Autorización actualizada' }, seguridad: true, errores: [400, 401] },
  { metodo: 'delete', ruta: '/me/datos', resumen: 'Supresión de la cuenta (Ley 1581)', etiqueta: 'identidad', respuesta: { codigo: 204, descripcion: 'Suprimida' }, seguridad: true },
  { metodo: 'get', ruta: '/salud', resumen: 'Estado del servicio y de la base de datos', etiqueta: 'operacion', respuesta: { codigo: 200, descripcion: 'En servicio' } },
];

/** Identificador de operación: getEstablecimientosPorId, postReportesPorIdVotos… (sin expresiones regulares). */
function idOperacion(r: Ruta): string {
  const palabras = r.ruta
    .split('/')
    .filter(Boolean)
    .flatMap((p) => (p.startsWith('{') ? ['por', p.slice(1, -1)] : p.split('-')));
  return r.metodo + palabras.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
}

function esquema(s: ZodType, io: 'input' | 'output'): Record<string, unknown> {
  const { $schema: _omitido, ...resto } = z.toJSONSchema(s, { io, unrepresentable: 'any' }) as Record<string, unknown>;
  return resto;
}

export function documentoOpenApi(): Record<string, unknown> {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const r of RUTAS) {
    const parametros: unknown[] = (r.parametros ?? []).map((p) => ({ name: p.nombre, in: p.en, required: true, description: p.descripcion, schema: { type: 'string' } }));
    if (r.consulta) {
      const js = esquema(r.consulta, 'input') as { properties?: Record<string, unknown>; required?: string[] };
      for (const [nombre, s] of Object.entries(js.properties ?? {})) {
        parametros.push({ name: nombre, in: 'query', required: js.required?.includes(nombre) ?? false, schema: s });
      }
    }
    const respuestas: Record<string, unknown> = {
      [String(r.respuesta?.codigo ?? 200)]: {
        description: r.respuesta?.descripcion ?? 'OK',
        ...(r.respuesta?.esquema ? { content: { 'application/json': { schema: esquema(r.respuesta.esquema, 'output') } } } : {}),
      },
    };
    // 400 si hay entrada que validar y 429 siempre: el límite general por IP aplica a todas las rutas.
    const errores = new Set([...(r.errores ?? []), ...(r.consulta || r.cuerpo ? [400] : []), 429]);
    for (const e of [...errores].sort((a, b) => a - b)) {
      respuestas[String(e)] = { description: 'Error (RFC 9457)', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/Problema' } } } };
    }
    paths[r.ruta] ??= {};
    paths[r.ruta]![r.metodo] = {
      operationId: idOperacion(r),
      tags: [r.etiqueta],
      summary: r.resumen,
      ...(parametros.length > 0 ? { parameters: parametros } : {}),
      ...(r.cuerpo ? { requestBody: { required: true, content: { 'application/json': { schema: esquema(r.cuerpo, 'input') } } } } : {}),
      responses: respuestas,
      // Lista vacía = ruta pública explícita.
      security: r.seguridad ? [{ bearer: [] }] : [],
    };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'PrecioJusto — API v1',
      version: '1.0.0',
      description:
        'API REST de la plataforma colaborativa de comparación de precios. Errores en formato Problem Details (RFC 9457). ' +
        'Las lecturas públicas son cacheables 30 s. La ubicación del consumidor se redondea y no se persiste.',
      license: { name: 'MIT', identifier: 'MIT' },
    },
    servers: [{ url: '/api/v1' }],
    paths,
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      schemas: { Problema: esquema(C.ProblemaSchema, 'output') },
    },
  };
}
