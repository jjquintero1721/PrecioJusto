/**
 * Canasta comparada (anexo 1, opción A1; ADR-0033 y ADR-0034). Lista informativa: no genera pedidos.
 */
import { ErrorDominio } from './errores';

export const MAXIMO_PRODUCTOS_CANASTA = 20;
const MAXIMA_CANTIDAD = 100;

export type CriterioCanasta = 'disponibles' | 'total';

/** Producto de la canasta con su cantidad en la unidad base del producto (kg, L o unidad). */
export interface ItemCanasta {
  productoId: string;
  cantidad: number;
}

/** Precio participante (vigente o con advertencia) de una presentación en un establecimiento. */
export interface PrecioCanasta {
  establecimientoId: string;
  productoId: string;
  presentacionId: string;
  precioUnidad: number;
}

export interface LineaCanasta {
  productoId: string;
  presentacionId: string;
  cantidad: number;
  precioUnidad: number;
  subtotalCop: number;
}

export interface ResultadoCanasta {
  establecimientoId: string;
  totalCop: number;
  disponibles: number;
  faltantes: string[];
  lineas: LineaCanasta[];
}

/** RN-K01: entre 1 y 20 productos distintos, cantidades en (0, 100]. */
export function validarCanasta(items: readonly ItemCanasta[]): void {
  if (items.length === 0) throw new ErrorDominio('CANASTA_VACIA', 'La canasta debe tener al menos un producto');
  if (items.length > MAXIMO_PRODUCTOS_CANASTA) {
    throw new ErrorDominio('CANASTA_DEMASIADO_GRANDE', `La canasta admite como máximo ${MAXIMO_PRODUCTOS_CANASTA} productos`);
  }
  if (new Set(items.map((i) => i.productoId)).size !== items.length) {
    throw new ErrorDominio('CANASTA_PRODUCTO_REPETIDO', 'Cada producto aparece una sola vez en la canasta');
  }
  for (const { cantidad } of items) {
    if (!(Number.isFinite(cantidad) && cantidad > 0 && cantidad <= MAXIMA_CANTIDAD)) {
      throw new ErrorDominio('CANASTA_CANTIDAD_INVALIDA', `La cantidad debe ser mayor que 0 y como máximo ${MAXIMA_CANTIDAD}`);
    }
  }
}

/** Menor precio por unidad; a igual precio, la presentación de menor identificador (resultado determinista). */
function esMejorPrecio(candidato: PrecioCanasta, actual: PrecioCanasta | undefined): boolean {
  if (!actual) return true;
  return candidato.precioUnidad - actual.precioUnidad < 0 || (candidato.precioUnidad === actual.precioUnidad && candidato.presentacionId < actual.presentacionId);
}

/** Menor precio por unidad de cada producto en cada establecimiento: establecimiento → producto → precio. */
function mejoresPrecios(precios: readonly PrecioCanasta[], productos: ReadonlySet<string>): Map<string, Map<string, PrecioCanasta>> {
  const mejores = new Map<string, Map<string, PrecioCanasta>>();
  for (const p of precios.filter((x) => productos.has(x.productoId))) {
    const delEstablecimiento = mejores.get(p.establecimientoId) ?? new Map<string, PrecioCanasta>();
    if (esMejorPrecio(p, delEstablecimiento.get(p.productoId))) delEstablecimiento.set(p.productoId, p);
    mejores.set(p.establecimientoId, delEstablecimiento);
  }
  return mejores;
}

/** RN-K02 y RN-K03: líneas con precio, faltantes y total de un establecimiento. */
function resultadoDe(establecimientoId: string, items: readonly ItemCanasta[], mejores: ReadonlyMap<string, PrecioCanasta>): ResultadoCanasta {
  const lineas: LineaCanasta[] = [];
  const faltantes: string[] = [];
  for (const item of items) {
    const precio = mejores.get(item.productoId);
    if (!precio) {
      faltantes.push(item.productoId);
      continue;
    }
    lineas.push({
      productoId: item.productoId,
      presentacionId: precio.presentacionId,
      cantidad: item.cantidad,
      precioUnidad: precio.precioUnidad,
      subtotalCop: Math.round(item.cantidad * precio.precioUnidad),
    });
  }
  return { establecimientoId, totalCop: lineas.reduce((s, l) => s + l.subtotalCop, 0), disponibles: lineas.length, faltantes, lineas };
}

type Comparador = (a: ResultadoCanasta, b: ResultadoCanasta) => number;

/** RN-K04: cada criterio con su desempate; el identificador da un orden total y estable. */
const COMPARADORES: Record<CriterioCanasta, Comparador> = {
  disponibles: (a, b) => b.disponibles - a.disponibles || a.totalCop - b.totalCop,
  total: (a, b) => a.totalCop - b.totalCop || b.disponibles - a.disponibles,
};

/** Compara la canasta en cada establecimiento y los ordena por el criterio declarado (RN-K02 a RN-K05). */
export function compararCanasta(items: readonly ItemCanasta[], precios: readonly PrecioCanasta[], criterio: CriterioCanasta): ResultadoCanasta[] {
  validarCanasta(items);
  // Orden canónico de los productos: el resultado no depende del orden en que el usuario los agregó.
  const itemsCanonicos = [...items].sort((a, b) => a.productoId.localeCompare(b.productoId));
  const mejores = mejoresPrecios(precios, new Set(items.map((i) => i.productoId)));
  const comparar = COMPARADORES[criterio];
  return [...mejores.entries()]
    .map(([establecimientoId, delEstablecimiento]) => resultadoDe(establecimientoId, itemsCanonicos, delEstablecimiento))
    .sort((a, b) => comparar(a, b) || a.establecimientoId.localeCompare(b.establecimientoId));
}

const DESCRIPCIONES: Record<CriterioCanasta, string> = {
  disponibles: 'Más productos disponibles primero; a igual cantidad, menor total',
  total: 'Menor total primero; a igual total, más productos disponibles',
};

/** Texto que la interfaz muestra encima de los resultados (EC-06: criterio declarado). */
export function describirCriterioCanasta(criterio: CriterioCanasta): string {
  return DESCRIPCIONES[criterio];
}
