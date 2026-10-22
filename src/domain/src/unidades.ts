import { ErrorDominio } from './errores';

export type Dimension = 'masa' | 'volumen' | 'conteo';
export type UnidadBase = 'kg' | 'L' | 'und';

/** Factor de conversión de cada unidad a la unidad base de su dimensión (ADR-0011). */
const UNIDADES = {
  g: { dimension: 'masa', factor: 0.001 },
  kg: { dimension: 'masa', factor: 1 },
  lb_co: { dimension: 'masa', factor: 0.5 }, // libra de mercado colombiana: 500 g
  lb: { dimension: 'masa', factor: 0.45359237 }, // libra internacional
  ml: { dimension: 'volumen', factor: 0.001 },
  cc: { dimension: 'volumen', factor: 0.001 },
  L: { dimension: 'volumen', factor: 1 },
  und: { dimension: 'conteo', factor: 1 },
  docena: { dimension: 'conteo', factor: 12 },
} as const satisfies Record<string, { dimension: Dimension; factor: number }>;

const BASE_POR_DIMENSION: Record<Dimension, UnidadBase> = { masa: 'kg', volumen: 'L', conteo: 'und' };

export type Unidad = keyof typeof UNIDADES;
export const UNIDADES_VALIDAS = Object.keys(UNIDADES) as Unidad[];

export interface Presentacion {
  cantidad: number;
  unidad: Unidad;
  unidadesPorEmpaque?: number;
}

export interface PrecioUnitario {
  valor: number;
  unidadBase: UnidadBase;
}

export function dimensionDe(unidad: Unidad): Dimension {
  return UNIDADES[unidad].dimension;
}

export function cantidadEnUnidadBase(cantidad: number, unidad: Unidad): number {
  return cantidad * UNIDADES[unidad].factor;
}

function validar(valorCop: number, presentacion: Presentacion): void {
  if (!Number.isInteger(valorCop) || valorCop <= 0) {
    throw new ErrorDominio('VALOR_INVALIDO', 'El valor debe ser un entero positivo de pesos');
  }
  const empaque = presentacion.unidadesPorEmpaque ?? 1;
  if (!Number.isFinite(presentacion.cantidad) || presentacion.cantidad <= 0 || !Number.isInteger(empaque) || empaque <= 0) {
    throw new ErrorDominio('CANTIDAD_INVALIDA', 'La cantidad y las unidades por empaque deben ser positivas');
  }
}

/** Precio por kg, L o unidad, redondeado a centavos (RN-01). */
export function precioPorUnidad(valorCop: number, presentacion: Presentacion): PrecioUnitario {
  validar(valorCop, presentacion);
  const total = cantidadEnUnidadBase(presentacion.cantidad, presentacion.unidad) * (presentacion.unidadesPorEmpaque ?? 1);
  return {
    valor: Math.round((valorCop / total) * 100) / 100,
    unidadBase: BASE_POR_DIMENSION[dimensionDe(presentacion.unidad)],
  };
}

/** Comparador por precio por unidad; solo admite presentaciones de la misma dimensión. */
export function compararPorUnidad(
  a: { valorCop: number; presentacion: Presentacion },
  b: { valorCop: number; presentacion: Presentacion },
): number {
  if (dimensionDe(a.presentacion.unidad) !== dimensionDe(b.presentacion.unidad)) {
    throw new ErrorDominio('DIMENSION_INCOMPATIBLE', 'No se pueden comparar presentaciones de distinta dimensión');
  }
  return precioPorUnidad(a.valorCop, a.presentacion).valor - precioPorUnidad(b.valorCop, b.presentacion).valor;
}
