import { ErrorDominio } from './errores';

export type Unidad = 'g' | 'kg' | 'lb_co' | 'lb' | 'ml' | 'cc' | 'L' | 'und' | 'docena';
export type Dimension = 'masa' | 'volumen' | 'conteo';
export type UnidadBase = 'kg' | 'L' | 'und';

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
  if (unidad === 'g' || unidad === 'kg' || unidad === 'lb_co' || unidad === 'lb') return 'masa';
  if (unidad === 'ml' || unidad === 'cc' || unidad === 'L') return 'volumen';
  return 'conteo';
}

export function cantidadEnUnidadBase(cantidad: number, unidad: Unidad): number {
  switch (unidad) {
    case 'g':
    case 'ml':
    case 'cc':
      return cantidad / 1000;
    case 'lb_co':
      return cantidad * 0.5;
    case 'lb':
      return cantidad * 0.45359237;
    case 'docena':
      return cantidad * 12;
    default:
      return cantidad;
  }
}

export function precioPorUnidad(valorCop: number, presentacion: Presentacion): PrecioUnitario {
  if (!Number.isInteger(valorCop) || valorCop <= 0) {
    throw new ErrorDominio('VALOR_INVALIDO', 'El valor debe ser un entero positivo de pesos');
  }
  const empaque = presentacion.unidadesPorEmpaque ?? 1;
  if (!Number.isFinite(presentacion.cantidad) || presentacion.cantidad <= 0 || !Number.isInteger(empaque) || empaque <= 0) {
    throw new ErrorDominio('CANTIDAD_INVALIDA', 'La cantidad y las unidades por empaque deben ser positivas');
  }
  const total = cantidadEnUnidadBase(presentacion.cantidad, presentacion.unidad) * empaque;
  const dimension = dimensionDe(presentacion.unidad);
  const unidadBase: UnidadBase = dimension === 'masa' ? 'kg' : dimension === 'volumen' ? 'L' : 'und';
  return { valor: Math.round((valorCop / total) * 100) / 100, unidadBase };
}

export function compararPorUnidad(
  a: { valorCop: number; presentacion: Presentacion },
  b: { valorCop: number; presentacion: Presentacion },
): number {
  if (dimensionDe(a.presentacion.unidad) !== dimensionDe(b.presentacion.unidad)) {
    throw new ErrorDominio('DIMENSION_INCOMPATIBLE', 'No se pueden comparar presentaciones de distinta dimensión');
  }
  return precioPorUnidad(a.valorCop, a.presentacion).valor - precioPorUnidad(b.valorCop, b.presentacion).valor;
}
