/**
 * Planes y suscripciones prepagadas de los comercios (ADR-0028, ADR-0029, ADR-0030).
 * Lo que se paga es escala; nada de esto interviene en el orden de la comparación (RN-C06).
 */
import { ErrorDominio } from './errores';

export type Plan = 'esencial' | 'comercio' | 'multisede';
export type PlanPago = Exclude<Plan, 'esencial'>;
export type Periodo = 'mensual' | 'anual';
export type EstadoSuscripcion = 'pendiente_pago' | 'activa' | 'cancelada' | 'vencida';

export interface DefinicionPlan {
  nombre: string;
  /** Establecimientos verificados que puede administrar una cuenta. */
  establecimientos: number;
  promocionesPorEstablecimiento: number;
  /** Precio en pesos colombianos, antes de IVA. */
  precio: Record<Periodo, number>;
}

/** RN-C05. Los precios son hipótesis por validar con comercios (CAMPO-01). */
export const PLANES: Readonly<Record<Plan, DefinicionPlan>> = {
  esencial: { nombre: 'Esencial', establecimientos: 1, promocionesPorEstablecimiento: 3, precio: { mensual: 0, anual: 0 } },
  comercio: { nombre: 'Comercio', establecimientos: 3, promocionesPorEstablecimiento: 20, precio: { mensual: 29_900, anual: 299_000 } },
  multisede: { nombre: 'Multisede', establecimientos: 15, promocionesPorEstablecimiento: 20, precio: { mensual: 79_900, anual: 799_000 } },
};

export interface Suscripcion {
  plan: PlanPago;
  periodo: Periodo;
  estado: EstadoSuscripcion;
  vigenteHasta: Date | null;
}

export interface Monto {
  montoCentavos: number;
  moneda: 'COP';
}

/** RN-C09: el monto sale siempre del catálogo, nunca del cliente. */
export function precioPlan(plan: PlanPago, periodo: Periodo): Monto {
  return { montoCentavos: PLANES[plan].precio[periodo] * 100, moneda: 'COP' };
}

/** Una suscripción cancelada conserva los beneficios hasta su fecha de fin. */
const ESTADOS_CON_VIGENCIA: ReadonlySet<EstadoSuscripcion> = new Set(['activa', 'cancelada']);

function finDeVigencia(s: Suscripcion): Date | null {
  return ESTADOS_CON_VIGENCIA.has(s.estado) ? s.vigenteHasta : null;
}

function otorgaBeneficios(s: Suscripcion, ahora: Date): boolean {
  const fin = finDeVigencia(s);
  return fin !== null && fin > ahora;
}

/** RN-C05: una cuenta sin suscripción vigente tiene el plan Esencial. */
export function planVigente(s: Suscripcion | null, ahora: Date): Plan {
  return s && otorgaBeneficios(s, ahora) ? s.plan : 'esencial';
}

/** RF-C11: ¿cabe un elemento más dentro del límite? */
export function puedeAgregar(limite: number, actuales: number): boolean {
  return actuales < limite;
}

/** Suma meses en UTC; si el día no existe en el mes destino, se usa el último día de ese mes. */
function sumarMeses(fecha: Date, meses: number): Date {
  const destino = new Date(fecha.getTime());
  const dia = destino.getUTCDate();
  destino.setUTCDate(1);
  destino.setUTCMonth(destino.getUTCMonth() + meses);
  const ultimo = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0)).getUTCDate();
  destino.setUTCDate(Math.min(dia, ultimo));
  return destino;
}

/** RN-C07: un pago extiende desde la fecha de fin vigente, o desde el pago si no hay vigencia. */
export function extenderVigencia(vigenteHasta: Date | null, periodo: Periodo, fechaPago: Date): Date {
  const desde = vigenteHasta && vigenteHasta > fechaPago ? vigenteHasta : fechaPago;
  return sumarMeses(desde, periodo === 'anual' ? 12 : 1);
}

/** RN-C09: aplicar un pago aprobado es idempotente; un pago ya aplicado no cambia nada. */
export function aplicarPago(s: Suscripcion, pago: { aplicadoEn: Date | null }, ahora: Date): { suscripcion: Suscripcion; aplicado: boolean } {
  if (pago.aplicadoEn) return { suscripcion: s, aplicado: false };
  return { suscripcion: { ...s, estado: 'activa', vigenteHasta: extenderVigencia(s.vigenteHasta, s.periodo, ahora) }, aplicado: true };
}

/** RN-C07: cancelar evita nuevos periodos, pero los beneficios siguen hasta la fecha de fin. */
export function cancelarSuscripcion(s: Suscripcion): Suscripcion {
  if (s.estado !== 'activa') throw new ErrorDominio('SUSCRIPCION_NO_ACTIVA', 'Solo se puede cancelar una suscripción activa');
  return { ...s, estado: 'cancelada' };
}

/** RN-C08: al llegar la fecha de fin, la suscripción vence y la cuenta vuelve a Esencial. */
export function vencerSuscripcion(s: Suscripcion, ahora: Date): Suscripcion {
  const fin = finDeVigencia(s);
  return fin !== null && fin <= ahora ? { ...s, estado: 'vencida' } : s;
}

/** RN-C09: referencia única por suscripción y número de pago. */
export function referenciaPago(suscripcionId: string, numero: number): string {
  return `PJ-${suscripcionId}-${numero}`;
}

export interface DatosPago {
  referencia: string;
  montoCentavos: number;
  moneda: string;
}

/** RN-C09: un evento solo se acepta si corresponde exactamente al pago preparado. */
export function coincidePago(esperado: DatosPago, recibido: DatosPago): boolean {
  return esperado.referencia === recibido.referencia && esperado.montoCentavos === recibido.montoCentavos && esperado.moneda === recibido.moneda;
}

/** RN-C08: los elementos que superan el límite, empezando por los más recientes, se pausan (no se borran). */
export function excedentes<T extends { creadoEn: Date }>(elementos: readonly T[], limite: number): T[] {
  return [...elementos].sort((a, b) => a.creadoEn.getTime() - b.creadoEn.getTime()).slice(limite);
}
