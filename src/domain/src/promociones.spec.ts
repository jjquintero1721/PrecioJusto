import { describe, expect, it } from 'vitest';
import { ErrorDominio } from './errores';
import { describirPromocion, participaEnOrden, precioConPromocion, precioUnitarioPagueLleve, promocionActiva, validarPromocion, type Promocion } from './promociones';

const inicio = new Date('2026-11-01T00:00:00Z');
const dias = (n: number) => new Date(inicio.getTime() + n * 86_400_000);
const base = (cambios: Record<string, unknown>): Promocion => ({ tipo: 'descuento_porcentual', porcentaje: 20, inicio, fin: dias(7), ...cambios }) as unknown as Promocion;

describe('RN-C01 Descuento porcentual', () => {
  it('PU-PRO-01 el precio con descuento se redondea al peso', () => {
    expect(precioConPromocion(base({ porcentaje: 20 }), 4_250)).toBe(3_400);
    expect(precioConPromocion(base({ porcentaje: 15 }), 3_999)).toBe(3_399);
  });

  it('PU-PRO-02 el porcentaje debe estar entre más de 0 y 90', () => {
    expect(() => validarPromocion(base({ porcentaje: 0 }), 4_000)).toThrow(ErrorDominio);
    expect(() => validarPromocion(base({ porcentaje: 91 }), 4_000)).toThrow(ErrorDominio);
    expect(() => validarPromocion(base({ porcentaje: 90 }), 4_000)).not.toThrow();
  });
});

describe('RN-C02 Precio especial', () => {
  it('PU-PRO-03 debe ser menor que el precio regular vigente', () => {
    const especial = (precioEspecialCop: number) => base({ tipo: 'precio_especial', porcentaje: undefined, precioEspecialCop });
    expect(precioConPromocion(especial(3_500), 4_000)).toBe(3_500);
    expect(() => validarPromocion(especial(4_000), 4_000)).toThrow(ErrorDominio);
    expect(() => validarPromocion(especial(3_500), null)).toThrow(ErrorDominio);
    expect(() => validarPromocion(especial(3_500), 4_000)).not.toThrow();
  });
});

describe('RN-C03 Pague X lleve Y', () => {
  const pagueLleve = (pague: number, lleve: number) => base({ tipo: 'pague_lleve', porcentaje: undefined, pague, lleve }) as Extract<Promocion, { tipo: 'pague_lleve' }>;

  it('PU-PRO-04 exige 1 ≤ X < Y ≤ 10', () => {
    expect(() => validarPromocion(pagueLleve(2, 3), null)).not.toThrow();
    expect(() => validarPromocion(pagueLleve(3, 3), null)).toThrow(ErrorDominio);
    expect(() => validarPromocion(pagueLleve(0, 2), null)).toThrow(ErrorDominio);
    expect(() => validarPromocion(pagueLleve(5, 11), null)).toThrow(ErrorDominio);
  });

  it('PU-PRO-05 informa el precio por unidad comprando Y, pero no tiene precio directo ni entra al orden', () => {
    expect(precioUnitarioPagueLleve(pagueLleve(2, 3), 3_000)).toBe(2_000);
    expect(precioConPromocion(pagueLleve(2, 3), 3_000)).toBeNull();
    expect(participaEnOrden(pagueLleve(2, 3))).toBe(false);
    expect(participaEnOrden(base({}))).toBe(true);
    expect(participaEnOrden(base({ tipo: 'precio_especial', porcentaje: undefined, precioEspecialCop: 1 }))).toBe(true);
  });
});

describe('RN-C04 Vigencia', () => {
  it('PU-PRO-06 el inicio no puede ser posterior al fin y la duración máxima es de 60 días', () => {
    expect(() => validarPromocion(base({ fin: dias(-1) }), 4_000)).toThrow(ErrorDominio);
    expect(() => validarPromocion(base({ fin: dias(61) }), 4_000)).toThrow(ErrorDominio);
    expect(() => validarPromocion(base({ fin: dias(60) }), 4_000)).not.toThrow();
  });

  it('PU-PRO-07 está activa solo entre su inicio y su fin', () => {
    const p = base({});
    expect(promocionActiva(p, dias(-0.5))).toBe(false);
    expect(promocionActiva(p, inicio)).toBe(true);
    expect(promocionActiva(p, dias(7))).toBe(true);
    expect(promocionActiva(p, dias(7.01))).toBe(false);
  });
});

describe('RN-C12 Presentación separada', () => {
  it('PU-PRO-08 cada promoción tiene una descripción clara para su etiqueta', () => {
    expect(describirPromocion(base({ porcentaje: 20 }))).toBe('20 % de descuento');
    expect(describirPromocion(base({ tipo: 'precio_especial', porcentaje: undefined, precioEspecialCop: 3_500 }))).toBe('Precio especial de $ 3.500');
    expect(describirPromocion(base({ tipo: 'pague_lleve', porcentaje: undefined, pague: 2, lleve: 3 }))).toBe('Pague 2 lleve 3');
  });
});
