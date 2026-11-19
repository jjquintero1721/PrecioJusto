/**
 * Datos guardados en el dispositivo para registrar precios sin conexión (RF-05, EC-10): el catálogo de
 * productos con sus sinónimos y el directorio de establecimientos. Se refrescan cuando hay señal.
 */
import type { CatalogoCompleto, Establecimiento, Producto } from '@pj/contracts';
import { distanciaMetros, normalizarNombre } from '@pj/domain';
import { api } from './api';

const CLAVE_CATALOGO = 'pj.catalogo';
const CLAVE_ESTABLECIMIENTOS = 'pj.establecimientos';
const VIGENCIA_MS = 6 * 3_600_000;

type ProductoLocal = CatalogoCompleto['items'][number];
type EstablecimientoLocal = Establecimiento & { distanciaM: number | null };

interface Guardado<T> {
  guardadoEn: string;
  items: T[];
}

function leer<T>(clave: string): Guardado<T> | null {
  try {
    const crudo = localStorage.getItem(clave);
    return crudo ? (JSON.parse(crudo) as Guardado<T>) : null;
  } catch {
    return null;
  }
}

function escribir<T>(clave: string, items: T[]): void {
  try {
    localStorage.setItem(clave, JSON.stringify({ guardadoEn: new Date().toISOString(), items } satisfies Guardado<T>));
  } catch {
    /* sin almacenamiento: la app funciona igual con señal */
  }
}

const vencido = (g: Guardado<unknown> | null) => !g || Date.now() - new Date(g.guardadoEn).getTime() > VIGENCIA_MS;

/** Refresca los datos locales si tienen más de 6 horas (o si se pide forzar). No falla si no hay señal. */
export async function refrescarDatosLocales(forzar = false): Promise<void> {
  const tareas: Array<Promise<void>> = [];
  if (forzar || vencido(leer(CLAVE_CATALOGO))) {
    tareas.push(api<CatalogoCompleto>('/catalogo').then((r) => escribir(CLAVE_CATALOGO, r.items)));
  }
  if (forzar || vencido(leer(CLAVE_ESTABLECIMIENTOS))) {
    tareas.push(api<{ items: EstablecimientoLocal[] }>('/establecimientos?limite=200').then((r) => escribir(CLAVE_ESTABLECIMIENTOS, r.items)));
  }
  await Promise.allSettled(tareas);
}

/** Búsqueda en el catálogo guardado: nombre, marca, sinónimos o GTIN, sin tildes ni mayúsculas. */
export function buscarProductosLocales(texto: string, limite = 8): Producto[] {
  const catalogo = leer<ProductoLocal>(CLAVE_CATALOGO)?.items ?? [];
  const q = normalizarNombre(texto);
  if (q.length < 2) return [];
  const coincide = (p: ProductoLocal) =>
    [p.nombre, p.marca ?? '', ...p.sinonimos].some((t) => normalizarNombre(t).includes(q)) || p.presentaciones.some((pr) => pr.gtin === texto.trim());
  return catalogo
    .filter(coincide)
    .slice(0, limite)
    .map(({ sinonimos: _s, ...p }) => p);
}

/** Establecimientos guardados, ordenados por distancia al punto dado (calculada en el dispositivo, ADR-0018). */
export function establecimientosLocales(punto?: { lat: number; lon: number }, radioM = 1500, limite = 10): EstablecimientoLocal[] {
  const todos = leer<EstablecimientoLocal>(CLAVE_ESTABLECIMIENTOS)?.items ?? [];
  if (!punto) return todos.map((e) => ({ ...e, distanciaM: null }));
  return todos
    .map((e) => ({ ...e, distanciaM: Math.round(distanciaMetros(punto, e.ubicacion)) }))
    .filter((e) => e.distanciaM <= radioM)
    .sort((a, b) => a.distanciaM - b.distanciaM)
    .slice(0, limite);
}

export const hayDatosLocales = () => leer(CLAVE_CATALOGO) !== null;
