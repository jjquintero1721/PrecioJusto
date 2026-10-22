import { cantidadEnUnidadBase, dimensionDe, type Unidad } from './unidades';

/** Palabras que no distinguen productos («Arroz x 500 g», «Café de la marca…»). */
const PALABRAS_VACIAS: ReadonlySet<string> = new Set(['x', 'de', 'del', 'la', 'el', 'los', 'las', 'marca', 'por', 'con', 'y']);

/** Similitud mínima para proponer un producto existente como posible duplicado (ADR-0011). */
export const UMBRAL_DUPLICADO_PRODUCTO = 0.85;

/** Minúsculas, sin tildes ni puntuación, números separados de sus unidades y sin palabras vacías. */
export function normalizarNombre(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((p) => p.length > 0 && !PALABRAS_VACIAS.has(p))
    .join(' ');
}

/** Trigramas por palabra con el mismo relleno que pg_trgm (dos espacios antes, uno después). */
function trigramas(texto: string): Set<string> {
  const salida = new Set<string>();
  for (const palabra of normalizarNombre(texto).split(' ').filter(Boolean)) {
    const p = `  ${palabra} `;
    for (let i = 0; i + 3 <= p.length; i++) salida.add(p.slice(i, i + 3));
  }
  return salida;
}

/** Similitud de Jaccard entre trigramas (como pg_trgm). */
export function similitud(a: string, b: string): number {
  const ta = trigramas(a);
  const tb = trigramas(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let comunes = 0;
  for (const t of ta) if (tb.has(t)) comunes++;
  return comunes / (ta.size + tb.size - comunes);
}

export interface DescriptorPresentacion {
  gtin: string | null;
  nombre: string;
  marca: string | null;
  cantidad: number;
  unidad: Unidad;
}

export function mismaPresentacion(a: DescriptorPresentacion, b: DescriptorPresentacion): boolean {
  if (a.gtin && b.gtin) return a.gtin === b.gtin;
  if (normalizarNombre(a.nombre) !== normalizarNombre(b.nombre)) return false;
  if (normalizarNombre(a.marca ?? '') !== normalizarNombre(b.marca ?? '')) return false;
  if (dimensionDe(a.unidad) !== dimensionDe(b.unidad)) return false;
  return Math.abs(cantidadEnUnidadBase(a.cantidad, a.unidad) - cantidadEnUnidadBase(b.cantidad, b.unidad)) < 1e-9;
}

export function candidatosDuplicados<T extends { id: string; nombre: string }>(
  nombre: string,
  existentes: T[],
  umbral = UMBRAL_DUPLICADO_PRODUCTO,
): Array<T & { similitud: number }> {
  return existentes
    .map((e) => ({ ...e, similitud: similitud(nombre, e.nombre) }))
    .filter((e) => e.similitud >= umbral)
    .sort((x, y) => y.similitud - x.similitud);
}
