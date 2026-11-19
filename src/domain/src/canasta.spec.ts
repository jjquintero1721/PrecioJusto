import { describe, expect, it } from 'vitest';
import {
  compararCanasta,
  describirCriterioCanasta,
  validarCanasta,
  MAXIMO_PRODUCTOS_CANASTA,
  type ItemCanasta,
  type PrecioCanasta,
} from './canasta';
import { ErrorDominio } from './errores';

const canasta: ItemCanasta[] = [
  { productoId: 'arroz', cantidad: 2 },
  { productoId: 'aceite', cantidad: 1 },
  { productoId: 'huevos', cantidad: 30 },
];

const precios: PrecioCanasta[] = [
  // Tienda A: tiene los tres productos; el arroz en dos presentaciones
  { establecimientoId: 'A', productoId: 'arroz', presentacionId: 'arroz-500g', precioUnidad: 4600 },
  { establecimientoId: 'A', productoId: 'arroz', presentacionId: 'arroz-5kg', precioUnidad: 3900.5 },
  { establecimientoId: 'A', productoId: 'aceite', presentacionId: 'aceite-1L', precioUnidad: 9800 },
  { establecimientoId: 'A', productoId: 'huevos', presentacionId: 'huevos-30', precioUnidad: 520 },
  // Tienda B: más barata, pero sin aceite
  { establecimientoId: 'B', productoId: 'arroz', presentacionId: 'arroz-500g', precioUnidad: 3500 },
  { establecimientoId: 'B', productoId: 'huevos', presentacionId: 'huevos-30', precioUnidad: 480 },
  // Tienda C: solo un producto que no está en la canasta
  { establecimientoId: 'C', productoId: 'panela', presentacionId: 'panela-500g', precioUnidad: 6000 },
];

const porId = <T extends { establecimientoId: string }>(xs: T[], id: string) => xs.find((x) => x.establecimientoId === id)!;

function errorDe(f: () => unknown): string | undefined {
  try {
    f();
  } catch (e) {
    if (e instanceof ErrorDominio) return e.codigo;
    throw e;
  }
  return undefined;
}

function aleatorio(semilla: number) {
  let s = semilla;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}

describe('RN-K01 Validación de la canasta (ADR-0034)', () => {
  it('PU-CAN-01 exige entre 1 y 20 productos distintos con cantidades en (0, 100]', () => {
    expect(MAXIMO_PRODUCTOS_CANASTA).toBe(20);
    expect(errorDe(() => validarCanasta(canasta))).toBeUndefined();
    expect(errorDe(() => validarCanasta([]))).toBe('CANASTA_VACIA');
    const veintiuno = Array.from({ length: 21 }, (_, i) => ({ productoId: `p${i}`, cantidad: 1 }));
    expect(errorDe(() => validarCanasta(veintiuno))).toBe('CANASTA_DEMASIADO_GRANDE');
    expect(errorDe(() => validarCanasta([...canasta, { productoId: 'arroz', cantidad: 1 }]))).toBe('CANASTA_PRODUCTO_REPETIDO');
    for (const cantidad of [0, -1, 100.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(errorDe(() => validarCanasta([{ productoId: 'arroz', cantidad }]))).toBe('CANASTA_CANTIDAD_INVALIDA');
    }
    expect(errorDe(() => validarCanasta([{ productoId: 'arroz', cantidad: 100 }]))).toBeUndefined();
  });
});

describe('RN-K02 y RN-K03 Total por establecimiento y faltantes', () => {
  it('PU-CAN-02 cada línea usa el menor precio por unidad entre las presentaciones del producto y se redondea a pesos', () => {
    const a = porId(compararCanasta(canasta, precios, 'disponibles'), 'A');
    const arroz = a.lineas.find((l) => l.productoId === 'arroz')!;
    expect(arroz.presentacionId).toBe('arroz-5kg');
    expect(arroz.precioUnidad).toBe(3900.5);
    expect(arroz.subtotalCop).toBe(7801);
  });

  it('PU-CAN-03 el total es la suma de las líneas con precio', () => {
    const a = porId(compararCanasta(canasta, precios, 'disponibles'), 'A');
    // 2 × 3900,5 + 1 × 9800 + 30 × 520 = 7801 + 9800 + 15600
    expect(a.totalCop).toBe(33_200);
    expect(a.totalCop).toBe(a.lineas.reduce((s, l) => s + l.subtotalCop, 0));
  });

  it('PU-CAN-04 los productos sin precio se listan como faltantes y no suman al total', () => {
    const b = porId(compararCanasta(canasta, precios, 'disponibles'), 'B');
    expect(b.faltantes).toEqual(['aceite']);
    expect(b.disponibles).toBe(2);
    expect(b.lineas.map((l) => l.productoId)).toEqual(['arroz', 'huevos']);
    expect(b.totalCop).toBe(2 * 3500 + 30 * 480);
  });

  it('PU-CAN-05 un establecimiento sin ningún producto de la canasta no aparece (RN-K05)', () => {
    const ids = compararCanasta(canasta, precios, 'disponibles').map((r) => r.establecimientoId);
    expect(ids).not.toContain('C');
  });
});

describe('RN-K04 Orden por criterio declarado (EC-06)', () => {
  it('PU-CAN-06 «más productos disponibles»: primero la mayor cobertura y, a igual cobertura, el menor total', () => {
    const extra: PrecioCanasta[] = [
      ...precios,
      { establecimientoId: 'D', productoId: 'arroz', presentacionId: 'arroz-500g', precioUnidad: 3000 },
      { establecimientoId: 'D', productoId: 'huevos', presentacionId: 'huevos-30', precioUnidad: 400 },
    ];
    expect(compararCanasta(canasta, extra, 'disponibles').map((r) => r.establecimientoId)).toEqual(['A', 'D', 'B']);
  });

  it('PU-CAN-07 «menor total»: primero el menor total y, a igual total, la mayor cobertura', () => {
    const extra: PrecioCanasta[] = [
      ...precios,
      // E tiene el mismo total que B (21 400) pero cubre los tres productos
      { establecimientoId: 'E', productoId: 'arroz', presentacionId: 'arroz-500g', precioUnidad: 2000 },
      { establecimientoId: 'E', productoId: 'aceite', presentacionId: 'aceite-1L', precioUnidad: 3000 },
      { establecimientoId: 'E', productoId: 'huevos', presentacionId: 'huevos-30', precioUnidad: 480 },
    ];
    expect(compararCanasta(canasta, extra, 'total').map((r) => r.establecimientoId)).toEqual(['E', 'B', 'A']);
  });

  it('PU-CAN-08 el resultado no depende del orden de la entrada; el último desempate es el identificador', () => {
    const gemelos: PrecioCanasta[] = [
      { establecimientoId: 'Z', productoId: 'arroz', presentacionId: 'arroz-500g', precioUnidad: 3000 },
      { establecimientoId: 'Y', productoId: 'arroz', presentacionId: 'arroz-500g', precioUnidad: 3000 },
    ];
    const r1 = compararCanasta(canasta, [...precios, ...gemelos], 'total').map((r) => r.establecimientoId);
    const r2 = compararCanasta([...canasta].reverse(), [...gemelos, ...precios].reverse(), 'total').map((r) => r.establecimientoId);
    expect(r1).toEqual(r2);
    expect(r1.indexOf('Y')).toBeLessThan(r1.indexOf('Z'));
  });
});

describe('Propiedades de la canasta (EC-17: ningún faltante suma cero)', () => {
  it('PU-CAN-09 en canastas aleatorias, disponibles + faltantes = productos y el total es la suma exacta de las líneas', () => {
    const azar = aleatorio(17);
    const productos = Array.from({ length: 25 }, (_, i) => `p${i}`);
    for (let caso = 0; caso < 200; caso++) {
      const items = productos
        .filter(() => azar() < 0.6)
        .slice(0, 20)
        .map((productoId) => ({ productoId, cantidad: Math.round((0.5 + azar() * 4.5) * 10) / 10 }));
      if (items.length === 0) continue;
      const lista: PrecioCanasta[] = [];
      for (const e of ['e1', 'e2', 'e3', 'e4']) {
        for (const p of productos) {
          if (azar() < 0.5) lista.push({ establecimientoId: e, productoId: p, presentacionId: `${p}-x`, precioUnidad: Math.round(500 + azar() * 20000) / 10 });
        }
      }
      for (const r of compararCanasta(items, lista, azar() < 0.5 ? 'total' : 'disponibles')) {
        expect(r.disponibles + r.faltantes.length).toBe(items.length);
        expect(r.lineas).toHaveLength(r.disponibles);
        expect(r.totalCop).toBe(r.lineas.reduce((s, l) => s + l.subtotalCop, 0));
        for (const f of r.faltantes) expect(r.lineas.some((l) => l.productoId === f)).toBe(false);
        expect(r.disponibles).toBeGreaterThan(0);
      }
    }
  });
});

describe('Criterio declarado de la canasta', () => {
  it('PU-CAN-10 describe el criterio aplicado para mostrarlo encima de los resultados', () => {
    expect(describirCriterioCanasta('disponibles')).toBe('Más productos disponibles primero; a igual cantidad, menor total');
    expect(describirCriterioCanasta('total')).toBe('Menor total primero; a igual total, más productos disponibles');
  });
});
