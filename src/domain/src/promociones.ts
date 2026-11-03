/**
 * Promociones publicadas por los comercios (ADR-0025). Las promociones se presentan separadas de la
 * comparación (RN-C12); solo los descuentos directos pueden entrar al orden, y solo si el usuario lo pide.
 */
import { ErrorDominio } from './errores';

export type TipoPromocion = 'descuento_porcentual' | 'precio_especial' | 'pague_lleve';

export type Promocion =
  | { tipo: 'descuento_porcentual'; porcentaje: number; inicio: Date; fin: Date }
  | { tipo: 'precio_especial'; precioEspecialCop: number; inicio: Date; fin: Date }
  | { tipo: 'pague_lleve'; pague: number; lleve: number; inicio: Date; fin: Date };

const DURACION_MAXIMA_DIAS = 60;
const MAXIMO_LLEVE = 10;
const MAXIMO_PORCENTAJE = 90;

/** RN-C04: inicio ≤ fin y duración máxima. */
function validarVigencia(p: Promocion): void {
  if (p.inicio > p.fin) throw new ErrorDominio('PROMOCION_VIGENCIA', 'La fecha de inicio debe ser anterior o igual a la de fin');
  if (p.fin.getTime() - p.inicio.getTime() > DURACION_MAXIMA_DIAS * 86_400_000) {
    throw new ErrorDominio('PROMOCION_VIGENCIA', `Una promoción dura como máximo ${DURACION_MAXIMA_DIAS} días`);
  }
}

type Validador<T extends TipoPromocion> = (p: Extract<Promocion, { tipo: T }>, precioRegularCop: number | null) => void;

/** RN-C01 a RN-C03: una regla por tipo de promoción. */
const VALIDADORES: { [T in TipoPromocion]: Validador<T> } = {
  descuento_porcentual: (p) => {
    if (!(p.porcentaje > 0 && p.porcentaje <= MAXIMO_PORCENTAJE)) {
      throw new ErrorDominio('PROMOCION_PORCENTAJE', `El descuento debe ser mayor que 0 % y como máximo ${MAXIMO_PORCENTAJE} %`);
    }
  },
  precio_especial: (p, precioRegularCop) => {
    if (precioRegularCop === null) throw new ErrorDominio('PROMOCION_SIN_PRECIO', 'Publica primero el precio regular del producto');
    if (!(p.precioEspecialCop > 0 && p.precioEspecialCop < precioRegularCop)) {
      throw new ErrorDominio('PROMOCION_PRECIO_ESPECIAL', 'El precio especial debe ser menor que el precio regular');
    }
  },
  pague_lleve: (p) => {
    const enteros = Number.isInteger(p.pague) && Number.isInteger(p.lleve);
    if (!(enteros && p.pague >= 1 && p.pague < p.lleve && p.lleve <= MAXIMO_LLEVE)) {
      throw new ErrorDominio('PROMOCION_PAGUE_LLEVE', `En «pague X lleve Y» debe cumplirse 1 ≤ X < Y ≤ ${MAXIMO_LLEVE}`);
    }
  },
};

/** RN-C01 a RN-C04: valida una promoción frente al precio regular vigente del producto en el comercio. */
export function validarPromocion(p: Promocion, precioRegularCop: number | null): void {
  validarVigencia(p);
  (VALIDADORES[p.tipo] as (p: Promocion, precio: number | null) => void)(p, precioRegularCop);
}

/** RN-C04: activa solo en [inicio, fin]; vence sola. */
export function promocionActiva(p: Promocion, ahora: Date): boolean {
  return p.inicio <= ahora && ahora <= p.fin;
}

/** Precio de una unidad con un descuento directo; `null` si la promoción exige comprar varias unidades. */
export function precioConPromocion(p: Promocion, precioRegularCop: number): number | null {
  if (p.tipo === 'descuento_porcentual') return Math.round(precioRegularCop * (1 - p.porcentaje / 100));
  if (p.tipo === 'precio_especial') return p.precioEspecialCop;
  return null;
}

/** RN-C03: precio por unidad comprando las Y unidades (solo informativo). */
export function precioUnitarioPagueLleve(p: Extract<Promocion, { tipo: 'pague_lleve' }>, precioRegularCop: number): number {
  return Math.round((precioRegularCop * p.pague) / p.lleve);
}

/** ADR-0025: «pague X lleve Y» nunca entra al orden; los descuentos directos, solo con el criterio declarado. */
export function participaEnOrden(p: Promocion): boolean {
  return p.tipo !== 'pague_lleve';
}

const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

/** RN-C12: texto de la etiqueta de la promoción. */
export function describirPromocion(p: Promocion): string {
  if (p.tipo === 'descuento_porcentual') return `${p.porcentaje} % de descuento`;
  if (p.tipo === 'precio_especial') return `Precio especial de ${pesos.format(p.precioEspecialCop).replace(/\s/g, ' ')}`;
  return `Pague ${p.pague} lleve ${p.lleve}`;
}
