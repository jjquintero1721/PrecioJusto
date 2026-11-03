import { createHash, timingSafeEqual } from 'node:crypto';
import type { EventoPago } from '@pj/contracts';

/** Estado de una transacción, con los valores de Wompi. */
export type EstadoTransaccion = 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR' | 'PENDING';
export type EstadoTokenNequi = 'PENDING' | 'APPROVED' | 'DECLINED';

export interface Transaccion {
  id: string;
  referencia: string;
  estado: EstadoTransaccion;
  montoCentavos: number;
  moneda: string;
  /** PSE: dirección del banco a la que se lleva al titular. */
  urlPagoAsincrono?: string | null;
}

export interface Aceptacion {
  tokenAceptacion: string;
  tokenDatosPersonales: string;
}

export interface Terminos extends Aceptacion {
  enlaceAceptacion: string;
  enlaceDatosPersonales: string;
}

/** Cómo se cobra una transacción (ADR-0031). */
export type MetodoTransaccion =
  | { tipo: 'CARD'; token: string }
  | { tipo: 'FUENTE'; fuenteId: string; tipoFuente: 'CARD' | 'NEQUI' }
  | { tipo: 'NEQUI'; telefono: string }
  | { tipo: 'PSE'; tipoPersona: 0 | 1; tipoDocumento: 'CC' | 'NIT'; documento: string; banco: string; nombre: string; telefono: string };

export interface SolicitudTransaccion extends Aceptacion {
  referencia: string;
  montoCentavos: number;
  moneda: string;
  correo: string;
  descripcion: string;
  metodo: MetodoTransaccion;
  /** Dirección a la que el banco devuelve al titular (PSE). */
  urlRetorno: string;
}

/**
 * Puerto de la pasarela de pagos (ADR-0031). El adaptador de Wompi usa su API en el entorno de pruebas;
 * el simulador implementa el mismo contrato y los mismos datos de prueba para trabajar sin llaves ni red.
 * La plataforma nunca recibe el número de una tarjeta: el navegador lo tokeniza directamente en la pasarela.
 */
export abstract class PasarelaPagos {
  abstract readonly nombre: 'simulada' | 'wompi';
  /** Datos que necesita el navegador para tokenizar tarjetas. */
  abstract configuracionNavegador(): { llavePublica: string; urlTokenizacion: string };
  /** Términos de uso y autorización de datos que el titular debe aceptar (tokens de aceptación). */
  abstract terminos(): Promise<Terminos>;
  abstract bancosPse(): Promise<Array<{ codigo: string; nombre: string }>>;
  /** Fuente de pago reutilizable a partir de un token de tarjeta o de Nequi. */
  abstract crearFuente(f: Aceptacion & { tipo: 'CARD' | 'NEQUI'; token: string; correo: string }): Promise<string>;
  abstract tokenizarNequi(telefono: string): Promise<{ id: string; estado: EstadoTokenNequi }>;
  abstract estadoTokenNequi(id: string): Promise<EstadoTokenNequi>;
  abstract crearTransaccion(s: SolicitudTransaccion): Promise<Transaccion>;
  abstract consultarTransaccion(id: string): Promise<Transaccion | null>;
}

export const sha256 = (texto: string): string => createHash('sha256').update(texto).digest('hex');

/** Firma de integridad de Wompi: referencia + monto en centavos + moneda + secreto de integridad. */
export const firmaIntegridad = (referencia: string, montoCentavos: number, moneda: string, secreto: string): string => sha256(`${referencia}${montoCentavos}${moneda}${secreto}`);

/** Lee una propiedad anidada del evento, p. ej. `transaction.amount_in_cents`. */
function leer(datos: Record<string, unknown>, ruta: string): string {
  const valor = ruta.split('.').reduce<unknown>((v, clave) => (v && typeof v === 'object' ? (v as Record<string, unknown>)[clave] : undefined), datos);
  return typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean' ? String(valor) : '';
}

/**
 * Checksum de un evento según el esquema de Wompi: valores de `signature.properties` (leídos del propio
 * evento, sin una lista fija), luego `timestamp` y el secreto de eventos, con SHA-256 (ADR-0030).
 */
export function checksumEvento(evento: Pick<EventoPago, 'data' | 'timestamp' | 'signature'>, secreto: string): string {
  const valores = evento.signature.properties.map((p) => leer(evento.data, p)).join('');
  return sha256(`${valores}${evento.timestamp}${secreto}`);
}

/** Compara en tiempo constante el checksum recibido con el calculado. */
export function eventoAutentico(evento: EventoPago, secreto: string): boolean {
  const esperado = Buffer.from(checksumEvento(evento, secreto), 'utf8');
  const recibido = Buffer.from(evento.signature.checksum.toLowerCase(), 'utf8');
  return esperado.length === recibido.length && timingSafeEqual(esperado, recibido);
}

/** Construye un evento `transaction.updated` firmado (lo usan el simulador y las pruebas). */
export function eventoFirmado(t: Transaccion, secreto: string, timestamp = Math.floor(Date.now() / 1000)): EventoPago {
  const data = { transaction: { id: t.id, reference: t.referencia, status: t.estado, amount_in_cents: t.montoCentavos, currency: t.moneda } };
  const signature = { properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'], checksum: '' };
  return { event: 'transaction.updated', data, timestamp, signature: { ...signature, checksum: checksumEvento({ data, timestamp, signature }, secreto) } };
}
