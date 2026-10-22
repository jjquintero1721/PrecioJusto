import { describe, expect, it } from 'vitest';
import { candidatosDuplicados, mismaPresentacion, normalizarNombre, similitud } from './coincidencia';

describe('RN-02 Coincidencia de productos', () => {
  it('PU-CAT-01 normaliza mayúsculas, tildes, puntuación y palabras vacías', () => {
    expect(normalizarNombre('  Leche ALQUERÍA Entera.  ')).toBe('leche alqueria entera');
    expect(normalizarNombre('Arroz Diana x 500gr')).toBe('arroz diana 500 gr');
    expect(normalizarNombre('Café de la Marca Sello Rojo')).toBe('cafe sello rojo');
  });

  it('PU-CAT-02 la similitud de trigramas es 1 para nombres equivalentes y baja para productos distintos', () => {
    expect(similitud('Leche Alquería Entera', 'leche alqueria entera')).toBe(1);
    expect(similitud('Panela Cauca', 'Panela Cauka')).toBeGreaterThan(0.5);
    expect(similitud('Chocolate Corona', 'Chocolate Luker')).toBeLessThan(0.6);
    expect(similitud('', 'algo')).toBe(0);
  });

  it('PU-CAT-03 el mismo GTIN identifica la misma presentación aunque cambie el nombre', () => {
    expect(
      mismaPresentacion(
        { gtin: '7702001001234', nombre: 'Arroz Diana', marca: 'Diana', cantidad: 500, unidad: 'g' },
        { gtin: '7702001001234', nombre: 'arroz blanco', marca: null, cantidad: 0.5, unidad: 'kg' },
      ),
    ).toBe(true);
  });

  it('PU-CAT-04 sin GTIN coincide por nombre canónico, marca y contenido neto en unidad base', () => {
    const a = { gtin: null, nombre: 'Arroz Diana', marca: 'Diana', cantidad: 500, unidad: 'g' as const };
    expect(mismaPresentacion(a, { gtin: null, nombre: 'ARROZ DIANA', marca: 'diana', cantidad: 0.5, unidad: 'kg' })).toBe(true);
    expect(mismaPresentacion(a, { gtin: null, nombre: 'Arroz Diana', marca: 'Diana', cantidad: 1, unidad: 'kg' })).toBe(false);
    expect(mismaPresentacion(a, { gtin: null, nombre: 'Arroz Roa', marca: 'Roa', cantidad: 500, unidad: 'g' })).toBe(false);
    expect(mismaPresentacion(a, { gtin: null, nombre: 'Arroz Diana', marca: 'Diana', cantidad: 500, unidad: 'ml' })).toBe(false);
  });

  it('PU-CAT-05 propone candidatos duplicados con similitud ≥ 0,85, ordenados de mayor a menor', () => {
    const existentes = [
      { id: '1', nombre: 'Aceite Gourmet Familia' },
      { id: '2', nombre: 'Aceite gourmet familia.' },
      { id: '3', nombre: 'Aceite de oliva' },
    ];
    expect(candidatosDuplicados('ACEITE GOURMET FAMILIA', existentes).map((c) => c.id)).toEqual(['1', '2']);
    expect(candidatosDuplicados('Aceite de palma', existentes, 0.85)).toEqual([]);
  });
});
