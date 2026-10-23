/**
 * Métodos de pago guardados y renovación automática de suscripciones (ADR-0031).
 * La plataforma nunca conoce el número completo de una tarjeta: solo la marca, los últimos cuatro dígitos
 * y el identificador de la fuente de pago que guarda la pasarela.
 */
import type { Suscripcion } from './suscripciones';

export type TipoMetodo = 'CARD' | 'NEQUI' | 'PSE';
export type MarcaTarjeta = 'VISA' | 'MASTERCARD' | 'AMEX' | 'OTRA';

/** RN-C10: máximo de métodos guardados por cuenta. */
export const MAX_METODOS_PAGO = 5;

export function puedeGuardarMetodo(actuales: number): boolean {
  return actuales < MAX_METODOS_PAGO;
}

/** RN-C10: al eliminar el predeterminado, lo reemplaza el método más reciente que quede. */
export function nuevoPredeterminado(restantes: ReadonlyArray<{ id: string; creadoEn: Date }>): string | null {
  const [masReciente] = [...restantes].sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime());
  return masReciente?.id ?? null;
}

const soloDigitos = (texto: string) => texto.replace(/\D/g, '');

export function marcaTarjeta(numero: string): MarcaTarjeta {
  const n = soloDigitos(numero);
  if (n.startsWith('4')) return 'VISA';
  if (/^3[47]/.test(n)) return 'AMEX';
  const dos = Number(n.slice(0, 2));
  const cuatro = Number(n.slice(0, 4));
  if ((dos >= 51 && dos <= 55) || (cuatro >= 2221 && cuatro <= 2720)) return 'MASTERCARD';
  return 'OTRA';
}

/** Algoritmo de Luhn sobre números de 13 a 19 dígitos. */
export function numeroTarjetaValido(numero: string): boolean {
  const n = soloDigitos(numero);
  if (n.length < 13 || n.length > 19) return false;
  let suma = 0;
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    suma += d;
  }
  return suma % 10 === 0;
}

export function enmascararTelefono(telefono: string): string {
  const t = soloDigitos(telefono);
  return `${t.slice(0, 3)} ••• ${t.slice(-4)}`;
}

const NOMBRE_MARCA: Record<MarcaTarjeta, string> = { VISA: 'Visa', MASTERCARD: 'Mastercard', AMEX: 'American Express', OTRA: 'Tarjeta' };

export type MetodoVisible = { tipo: 'CARD'; marca: MarcaTarjeta; ultimos4: string } | { tipo: 'NEQUI'; telefono: string };

export function etiquetaMetodo(m: MetodoVisible): string {
  return m.tipo === 'CARD' ? `${NOMBRE_MARCA[m.marca]} terminada en ${m.ultimos4}` : `Nequi ${enmascararTelefono(m.telefono)}`;
}

/** RN-C11: PSE es un pago único que exige al titular entrar a su banco; no admite cobro automático. */
export function admiteRenovacion(tipo: TipoMetodo): boolean {
  return tipo !== 'PSE';
}

export interface SuscripcionRenovable extends Suscripcion {
  renovacionAutomatica: boolean;
  metodoPagoId: string | null;
}

export interface IntentoRenovacion {
  estado: 'pendiente' | 'aprobado' | 'rechazado' | 'abandonado';
  creadoEn: Date;
}

const VENTANA_MS = 24 * 3_600_000;
const ESPERA_REINTENTO_MS = 8 * 3_600_000;
const MAX_INTENTOS = 2;
/** Un cobro en curso o ya aprobado bloquea otro; uno rechazado o abandonado cuenta como intento fallido. */
const EN_CURSO: ReadonlySet<IntentoRenovacion['estado']> = new Set(['pendiente', 'aprobado']);

/**
 * RN-C11: se cobra el periodo siguiente dentro de las 24 horas previas al fin, con un método guardado y
 * la renovación automática activa; sin cobros simultáneos y con un reintento a las 8 horas tras un rechazo.
 * `intentos` son los cobros automáticos ya hechos en esta ventana.
 */
export function debeRenovar(s: SuscripcionRenovable, intentos: readonly IntentoRenovacion[], ahora: Date): boolean {
  if (s.estado !== 'activa' || !s.renovacionAutomatica || !s.metodoPagoId || !s.vigenteHasta) return false;
  const restante = s.vigenteHasta.getTime() - ahora.getTime();
  if (restante <= 0 || restante > VENTANA_MS) return false;
  if (intentos.some((i) => EN_CURSO.has(i.estado))) return false;
  const rechazos = intentos.filter((i) => !EN_CURSO.has(i.estado));
  if (rechazos.length >= MAX_INTENTOS) return false;
  const ultimo = Math.max(0, ...rechazos.map((i) => i.creadoEn.getTime()));
  return ahora.getTime() - ultimo >= ESPERA_REINTENTO_MS;
}
