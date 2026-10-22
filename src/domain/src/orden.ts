export type CodigoCriterio = 'precio_unidad' | 'distancia' | 'precio_desplazamiento';

export interface CriterioOrden {
  codigo: CodigoCriterio;
  tarifaKm?: number;
}

export interface ElementoComparable {
  id: string;
  valorCop: number;
  precioUnidad: number;
  distanciaM: number | null;
  observadoEn: Date;
}

export function ordenarComparacion<T extends ElementoComparable>(items: readonly T[], criterio: CriterioOrden): T[] {
  const tarifa = criterio.tarifaKm ?? 0;
  const clave = (x: T): number => {
    if (criterio.codigo === 'precio_unidad') return x.precioUnidad;
    if (criterio.codigo === 'distancia') return x.distanciaM ?? Number.POSITIVE_INFINITY;
    if (tarifa > 0 && x.distanciaM === null) return Number.POSITIVE_INFINITY;
    return x.valorCop + 2 * ((x.distanciaM ?? 0) / 1000) * tarifa;
  };
  return [...items].sort(
    (a, b) =>
      clave(a) - clave(b) ||
      a.precioUnidad - b.precioUnidad ||
      b.observadoEn.getTime() - a.observadoEn.getTime() ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

export function describirCriterio(criterio: CriterioOrden, unidadBase: string): string {
  if (criterio.codigo === 'precio_unidad') return `Precio por ${unidadBase}, de menor a mayor`;
  if (criterio.codigo === 'distancia') return 'Distancia, de la más cercana a la más lejana';
  return `Precio + desplazamiento (ida y vuelta a $${criterio.tarifaKm ?? 0} por km), de menor a mayor`;
}
