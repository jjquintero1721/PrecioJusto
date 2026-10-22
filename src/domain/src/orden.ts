export type CodigoCriterio = 'precio_unidad' | 'distancia' | 'precio_desplazamiento';

export interface CriterioOrden {
  codigo: CodigoCriterio;
  /** Pesos por km recorrido, declarados por el usuario (solo para precio + desplazamiento). */
  tarifaKm?: number;
}

/**
 * Únicos atributos que pueden intervenir en el orden (ADR-0013). Cualquier otro atributo del elemento
 * (perfil de comercio, promociones, reputación) se ignora por construcción.
 */
export interface ElementoComparable {
  id: string;
  valorCop: number;
  precioUnidad: number;
  distanciaM: number | null;
  observadoEn: Date;
}

type Clave = (x: ElementoComparable, criterio: CriterioOrden) => number;
const SIN_DATO = Number.POSITIVE_INFINITY;

const CLAVES: Record<CodigoCriterio, Clave> = {
  precio_unidad: (x) => x.precioUnidad,
  distancia: (x) => x.distanciaM ?? SIN_DATO,
  precio_desplazamiento: (x, { tarifaKm = 0 }) => {
    if (tarifaKm === 0) return x.valorCop;
    return x.distanciaM === null ? SIN_DATO : x.valorCop + 2 * (x.distanciaM / 1000) * tarifaKm;
  },
};

/** Desempate total y estable: precio por unidad, observación más reciente, identificador. */
function desempate(a: ElementoComparable, b: ElementoComparable): number {
  return a.precioUnidad - b.precioUnidad || b.observadoEn.getTime() - a.observadoEn.getTime() || a.id.localeCompare(b.id);
}

/** RN-12: ordena una copia según el criterio declarado; no modifica la entrada. */
export function ordenarComparacion<T extends ElementoComparable>(items: readonly T[], criterio: CriterioOrden): T[] {
  const clave = CLAVES[criterio.codigo];
  return [...items].sort((a, b) => clave(a, criterio) - clave(b, criterio) || desempate(a, b));
}

const DESCRIPCIONES: Record<CodigoCriterio, (criterio: CriterioOrden, unidadBase: string) => string> = {
  precio_unidad: (_, unidadBase) => `Precio por ${unidadBase}, de menor a mayor`,
  distancia: () => 'Distancia, de la más cercana a la más lejana',
  precio_desplazamiento: ({ tarifaKm = 0 }) => `Precio + desplazamiento (ida y vuelta a $${tarifaKm} por km), de menor a mayor`,
};

/** Texto que la interfaz muestra encima de los resultados (EC-06: criterio declarado). */
export function describirCriterio(criterio: CriterioOrden, unidadBase: string): string {
  return DESCRIPCIONES[criterio.codigo](criterio, unidadBase);
}
