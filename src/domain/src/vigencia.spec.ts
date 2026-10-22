import { describe, expect, it } from 'vitest';
import { ErrorDominio } from './errores';
import { edadEnDias, etapaVigencia, factorDecaimiento } from './vigencia';

const ahora = new Date('2026-10-21T12:00:00-05:00');
const haceDias = (d: number) => new Date(ahora.getTime() - d * 86_400_000);

describe('RN-03 Vigencia por categoría', () => {
  it('PU-VIG-01 calcula la edad en días con fracción', () => {
    expect(edadEnDias(haceDias(1.5), ahora)).toBeCloseTo(1.5, 6);
  });

  it('PU-VIG-02 frescos: fresca hasta 3 días, envejecida hasta 7, caducada después', () => {
    expect(etapaVigencia('fresco', haceDias(3), ahora)).toBe('fresca');
    expect(etapaVigencia('fresco', haceDias(3.01), ahora)).toBe('envejecida');
    expect(etapaVigencia('fresco', haceDias(7), ahora)).toBe('envejecida');
    expect(etapaVigencia('fresco', haceDias(7.01), ahora)).toBe('caducada');
  });

  it('PU-VIG-03 empacados: fresca hasta 10 días, envejecida hasta 30, caducada después', () => {
    expect(etapaVigencia('empacado', haceDias(10), ahora)).toBe('fresca');
    expect(etapaVigencia('empacado', haceDias(29.9), ahora)).toBe('envejecida');
    expect(etapaVigencia('empacado', haceDias(30.5), ahora)).toBe('caducada');
  });

  it('PU-VIG-04 el decaimiento es 1 al observar y 0,5 en la vida media', () => {
    expect(factorDecaimiento('fresco', ahora, ahora)).toBe(1);
    expect(factorDecaimiento('fresco', haceDias(3), ahora)).toBeCloseTo(0.5, 10);
    expect(factorDecaimiento('empacado', haceDias(20), ahora)).toBeCloseTo(0.25, 10);
  });

  it('PU-VIG-05 tolera hasta 5 minutos de desfase de reloj y rechaza fechas futuras mayores', () => {
    const enCuatroMinutos = new Date(ahora.getTime() + 4 * 60_000);
    expect(edadEnDias(enCuatroMinutos, ahora)).toBe(0);
    expect(() => edadEnDias(new Date(ahora.getTime() + 10 * 60_000), ahora)).toThrow(ErrorDominio);
  });
});
