import { describe, expect, it } from 'vitest';
import { ErrorDominio } from './errores';
import { cantidadEnUnidadBase, compararPorUnidad, dimensionDe, precioPorUnidad } from './unidades';

describe('RN-01 Normalización por unidad', () => {
  it('PU-NOR-01 convierte gramos a kilogramos', () => {
    expect(precioPorUnidad(4100, { cantidad: 500, unidad: 'g' })).toEqual({ valor: 8200, unidadBase: 'kg' });
  });

  it('PU-NOR-02 convierte mililitros y centímetros cúbicos a litros', () => {
    expect(precioPorUnidad(12900, { cantidad: 900, unidad: 'ml' })).toEqual({ valor: 14333.33, unidadBase: 'L' });
    expect(precioPorUnidad(3000, { cantidad: 250, unidad: 'cc' })).toEqual({ valor: 12000, unidadBase: 'L' });
  });

  it('PU-NOR-03 la libra colombiana equivale a 500 g y la internacional a 453,59237 g', () => {
    expect(cantidadEnUnidadBase(1, 'lb_co')).toBe(0.5);
    expect(cantidadEnUnidadBase(1, 'lb')).toBeCloseTo(0.45359237, 10);
    expect(precioPorUnidad(3500, { cantidad: 1, unidad: 'lb_co' })).toEqual({ valor: 7000, unidadBase: 'kg' });
  });

  it('PU-NOR-04 expresa la docena y las unidades por empaque en unidades', () => {
    expect(precioPorUnidad(9600, { cantidad: 1, unidad: 'docena' })).toEqual({ valor: 800, unidadBase: 'und' });
    expect(precioPorUnidad(15000, { cantidad: 330, unidad: 'ml', unidadesPorEmpaque: 6 })).toEqual({
      valor: 7575.76,
      unidadBase: 'L',
    });
  });

  it('PU-NOR-05 identifica la dimensión de cada unidad', () => {
    expect(dimensionDe('kg')).toBe('masa');
    expect(dimensionDe('cc')).toBe('volumen');
    expect(dimensionDe('und')).toBe('conteo');
  });

  it('PU-NOR-06 compara presentaciones distintas de la misma dimensión por su precio por unidad', () => {
    const quinientos = { valorCop: 4100, presentacion: { cantidad: 500, unidad: 'g' as const } };
    const cincoKilos = { valorCop: 38000, presentacion: { cantidad: 5, unidad: 'kg' as const } };
    expect(compararPorUnidad(cincoKilos, quinientos)).toBeLessThan(0);
    expect(compararPorUnidad(quinientos, cincoKilos)).toBeGreaterThan(0);
  });

  it('PU-NOR-07 rechaza comparar dimensiones incompatibles', () => {
    const masa = { valorCop: 4100, presentacion: { cantidad: 500, unidad: 'g' as const } };
    const volumen = { valorCop: 4100, presentacion: { cantidad: 500, unidad: 'ml' as const } };
    expect(() => compararPorUnidad(masa, volumen)).toThrow(ErrorDominio);
  });

  it('PU-NOR-08 rechaza valores o cantidades no positivas o no finitas', () => {
    expect(() => precioPorUnidad(0, { cantidad: 500, unidad: 'g' })).toThrow(ErrorDominio);
    expect(() => precioPorUnidad(1000.5, { cantidad: 500, unidad: 'g' })).toThrow(ErrorDominio);
    expect(() => precioPorUnidad(1000, { cantidad: 0, unidad: 'g' })).toThrow(ErrorDominio);
    expect(() => precioPorUnidad(1000, { cantidad: Number.NaN, unidad: 'g' })).toThrow(ErrorDominio);
    expect(() => precioPorUnidad(1000, { cantidad: 500, unidad: 'g', unidadesPorEmpaque: 0 })).toThrow(ErrorDominio);
  });
});
