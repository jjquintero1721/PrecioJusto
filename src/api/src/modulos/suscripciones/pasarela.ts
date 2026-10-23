import { createHash, timingSafeEqual } from 'node:crypto';
import type { EventoPago } from '@pj/contracts';

/** Estado final o intermedio de una transacción, con los valores de Wompi. */
export type EstadoTransaccion = 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR' | 'PENDING';

export interface Transaccion {
  id: string;
  referencia: string;
  estado: EstadoTransaccion;
  montoCentavos: number;
  moneda: string;
}

export interface SolicitudPago {
  referencia: string;
  montoCentavos: number;
  moneda: string;
  /** Dirección a la que la pasarela devuelve al comercio después de pagar. */
  urlRetorno: string;
}

/**
 * Puerto de la pasarela de pagos (ADR-0029). El módulo de suscripciones no conoce al proveedor:
 * un adaptador simulado (por defecto) y uno de Wompi en entorno de pruebas lo implementan.
 */
export abstract class PasarelaPagos {
  abstract readonly nombre: 'simulada' | 'wompi';
  /** Devuelve la dirección de la página de pago para esa referencia y ese monto. */
  abstract prepararPago(s: SolicitudPago): Promise<string>;
  /** Consulta la transacción de una referencia (conciliación); `null` si la pasarela no la conoce. */
  abstract consultar(referencia: string): Promise<Transaccion | null>;
}

export const sha256 = (texto: string): string => createHash('sha256').update(texto).digest('hex');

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

/** Construye un evento `transaction.updated` firmado (lo usa la pasarela simulada y las pruebas). */
export function eventoFirmado(t: Transaccion, secreto: string, timestamp = Math.floor(Date.now() / 1000)): EventoPago {
  const data = { transaction: { id: t.id, reference: t.referencia, status: t.estado, amount_in_cents: t.montoCentavos, currency: t.moneda } };
  const signature = { properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'], checksum: '' };
  return { event: 'transaction.updated', data, timestamp, signature: { ...signature, checksum: checksumEvento({ data, timestamp, signature }, secreto) } };
}
