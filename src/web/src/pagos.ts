import type { ConfiguracionPago, PlanCatalogo } from '@pj/contracts';
import { marcaTarjeta, numeroTarjetaValido, type MarcaTarjeta } from '@pj/domain';

export interface DatosTarjeta {
  numero: string;
  titular: string;
  vence: string;
  cvc: string;
}

export interface TarjetaTokenizada {
  token: string;
  marca: MarcaTarjeta;
  ultimos4: string;
}

export const soloDigitos = (t: string) => t.replace(/\D/g, '');

/** Agrupa los dígitos como se imprimen en la tarjeta (4-6-5 en American Express). */
export function formatearNumero(texto: string): string {
  const d = soloDigitos(texto).slice(0, 19);
  const grupos = marcaTarjeta(d) === 'AMEX' ? [4, 6, 5] : [4, 4, 4, 4, 3];
  const partes: string[] = [];
  let i = 0;
  for (const g of grupos) {
    if (i >= d.length) break;
    partes.push(d.slice(i, i + g));
    i += g;
  }
  return partes.join(' ');
}

export function formatearVence(texto: string): string {
  const d = soloDigitos(texto).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

/** Errores de validación por campo, en lenguaje del usuario. */
export function validarTarjeta(t: DatosTarjeta): Partial<Record<keyof DatosTarjeta, string>> {
  const errores: Partial<Record<keyof DatosTarjeta, string>> = {};
  if (!numeroTarjetaValido(t.numero)) errores.numero = 'Revisa el número de la tarjeta.';
  if (t.titular.trim().length < 5) errores.titular = 'Escribe el nombre como aparece en la tarjeta.';
  const [mes, anio] = t.vence.split('/').map(Number);
  const vence = mes && anio ? new Date(2000 + anio, mes, 1) : null;
  if (!vence || mes! < 1 || mes! > 12 || vence <= new Date()) errores.vence = 'Revisa la fecha de vencimiento (MM/AA).';
  const largoCvc = marcaTarjeta(t.numero) === 'AMEX' ? 4 : 3;
  if (soloDigitos(t.cvc).length !== largoCvc) errores.cvc = `El código tiene ${largoCvc} dígitos.`;
  return errores;
}

/**
 * Tokeniza la tarjeta directamente en la pasarela con su llave pública (equivalente a `POST /v1/tokens/cards`
 * de Wompi). El número completo nunca llega a la API de PrecioJusto (ADR-0031).
 */
export async function tokenizarTarjeta(config: Pick<ConfiguracionPago, 'llavePublica' | 'urlTokenizacion'>, t: DatosTarjeta): Promise<TarjetaTokenizada> {
  const [mes, anio] = t.vence.split('/');
  let r: Response;
  try {
    r = await fetch(`${config.urlTokenizacion.replace(/\/$/, '')}/tokens/cards`, {
      method: 'POST',
      headers: { authorization: `Bearer ${config.llavePublica}`, 'content-type': 'application/json' },
      body: JSON.stringify({ number: soloDigitos(t.numero), cvc: soloDigitos(t.cvc), exp_month: mes, exp_year: anio, card_holder: t.titular.trim() }),
    });
  } catch {
    throw new Error('No pudimos conectar con la pasarela de pagos. Revisa tu conexión.');
  }
  const cuerpo = (await r.json().catch(() => ({}))) as { data?: { id: string; brand?: string; last_four?: string }; error?: { messages?: unknown; reason?: string }; title?: string };
  if (!r.ok || !cuerpo.data) throw new Error(cuerpo.error?.reason ?? cuerpo.title ?? 'La pasarela rechazó los datos de la tarjeta. Revísalos e inténtalo de nuevo.');
  const numero = soloDigitos(t.numero);
  return { token: cuerpo.data.id, marca: marcaTarjeta(numero), ultimos4: numero.slice(-4) };
}

/** Ahorro del pago anual frente a doce meses. */
export const ahorroAnual = (p: PlanCatalogo) => p.precio.mensual * 12 - p.precio.anual;

export const NOMBRE_METODO: Record<string, string> = {
  CARD: 'Tarjeta',
  CARD_GUARDADO: 'Tarjeta guardada',
  NEQUI: 'Nequi',
  NEQUI_GUARDADO: 'Nequi guardado',
  PSE: 'PSE',
};
