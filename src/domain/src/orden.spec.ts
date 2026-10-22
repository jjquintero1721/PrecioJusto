import { describe, expect, it } from 'vitest';
import { describirCriterio, ordenarComparacion, type ElementoComparable } from './orden';

const t = (h: number) => new Date(Date.UTC(2026, 9, 21, h));
const base: ElementoComparable[] = [
  { id: 'a', valorCop: 4100, precioUnidad: 8200, distanciaM: 1500, observadoEn: t(10) },
  { id: 'b', valorCop: 38000, precioUnidad: 7600, distanciaM: 3200, observadoEn: t(9) },
  { id: 'c', valorCop: 4000, precioUnidad: 8000, distanciaM: 300, observadoEn: t(8) },
  { id: 'd', valorCop: 4000, precioUnidad: 8000, distanciaM: null, observadoEn: t(11) },
];
const ids = (xs: ElementoComparable[]) => xs.map((x) => x.id);

function barajar<T>(xs: T[], semilla: number): T[] {
  const r = [...xs];
  let s = semilla;
  for (let i = r.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    const j = s % (i + 1);
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

describe('RN-12 Orden neutral de la comparación (EC-06)', () => {
  it('PU-ORD-01 por precio por unidad ascendente; empates por observación más reciente y luego por id', () => {
    expect(ids(ordenarComparacion(base, { codigo: 'precio_unidad' }))).toEqual(['b', 'd', 'c', 'a']);
  });

  it('PU-ORD-02 por distancia ascendente; los elementos sin distancia van al final', () => {
    expect(ids(ordenarComparacion(base, { codigo: 'distancia' }))).toEqual(['c', 'a', 'b', 'd']);
  });

  it('PU-ORD-03 por precio + desplazamiento con la tarifa declarada por el usuario', () => {
    // a: 4100 + 2·1,5·500 = 5600; c: 4000 + 2·0,3·500 = 4300; b: 38000 + 2·3,2·500 = 41200
    expect(ids(ordenarComparacion(base, { codigo: 'precio_desplazamiento', tarifaKm: 500 }))).toEqual(['c', 'a', 'b', 'd']);
    expect(ids(ordenarComparacion(base, { codigo: 'precio_desplazamiento' }))).toEqual(['d', 'c', 'a', 'b']);
  });

  it('PU-ORD-04 el orden es invariante ante atributos comerciales (perfil, promociones, reputación)', () => {
    const conComerciales = base.map((x, i) => ({
      ...x,
      perfilComercio: i % 2 === 0,
      promocion: { tipo: 'descuento', porcentaje: 50 },
      reputacionAutor: 1 - i / 10,
      patrocinado: true,
    }));
    for (const codigo of ['precio_unidad', 'distancia', 'precio_desplazamiento'] as const) {
      expect(ids(ordenarComparacion(conComerciales, { codigo, tarifaKm: 300 }))).toEqual(ids(ordenarComparacion(base, { codigo, tarifaKm: 300 })));
    }
  });

  it('PU-ORD-05 el orden es total y determinista: no depende del orden de entrada ni modifica la entrada', () => {
    const esperado = ids(ordenarComparacion(base, { codigo: 'precio_unidad' }));
    for (let s = 1; s <= 20; s++) {
      const entrada = barajar(base, s);
      const copia = ids(entrada);
      expect(ids(ordenarComparacion(entrada, { codigo: 'precio_unidad' }))).toEqual(esperado);
      expect(ids(entrada)).toEqual(copia);
    }
  });

  it('PU-ORD-06 describe el criterio aplicado en lenguaje claro', () => {
    expect(describirCriterio({ codigo: 'precio_unidad' }, 'kg')).toBe('Precio por kg, de menor a mayor');
    expect(describirCriterio({ codigo: 'distancia' }, 'kg')).toBe('Distancia, de la más cercana a la más lejana');
    expect(describirCriterio({ codigo: 'precio_desplazamiento', tarifaKm: 500 }, 'L')).toBe(
      'Precio + desplazamiento (ida y vuelta a $500 por km), de menor a mayor',
    );
  });
});
