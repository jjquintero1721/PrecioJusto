import { similitud } from './coincidencia';

export interface Punto {
  lat: number;
  lon: number;
}

export type PrecisionUbicacion = 'alta' | 'media' | 'baja';

/** Umbrales geográficos (ADR-0008, ADR-0018). */
export const PARAMETROS_GEO = {
  radioTierraM: 6_371_008.8,
  radioDuplicadoM: 75,
  similitudDuplicado: 0.7,
  radioCercaniaM: 150,
  precisionAltaM: 20,
  precisionMediaM: 100,
  decimalesConsulta: 3,
} as const;

const P = PARAMETROS_GEO;
const aRadianes = (grados: number) => (grados * Math.PI) / 180;

/** Distancia sobre la esfera (fórmula del haversine), suficiente a escala urbana. */
export function distanciaMetros(a: Punto, b: Punto): number {
  const dLat = aRadianes(b.lat - a.lat);
  const dLon = aRadianes(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aRadianes(a.lat)) * Math.cos(aRadianes(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * P.radioTierraM * Math.asin(Math.sqrt(h));
}

/** RN-10: establecimientos cercanos con nombre similar, del más cercano al más lejano. */
export function duplicadosCercanos<T extends { id: string; nombre: string; ubicacion: Punto }>(
  propuesto: { nombre: string; ubicacion: Punto },
  existentes: T[],
): Array<T & { distanciaM: number; similitud: number }> {
  return existentes
    .map((e) => ({
      ...e,
      distanciaM: distanciaMetros(propuesto.ubicacion, e.ubicacion),
      similitud: similitud(propuesto.nombre, e.nombre),
    }))
    .filter((e) => e.distanciaM <= P.radioDuplicadoM && e.similitud >= P.similitudDuplicado)
    .sort((a, b) => a.distanciaM - b.distanciaM);
}

export function clasificarPrecision(precisionM: number): PrecisionUbicacion {
  if (precisionM <= P.precisionAltaM) return 'alta';
  return precisionM <= P.precisionMediaM ? 'media' : 'baja';
}

/**
 * RN-11: se ejecuta en el dispositivo; al servidor solo viajan el booleano y la categoría de precisión,
 * nunca las coordenadas del reportante.
 */
export function verificarCercania(
  dispositivo: Punto,
  establecimiento: Punto,
  precisionM: number,
): { cercaniaVerificada: boolean; precision: PrecisionUbicacion } {
  const precision = clasificarPrecision(precisionM);
  const cerca = distanciaMetros(dispositivo, establecimiento) <= P.radioCercaniaM;
  return { cercaniaVerificada: precision !== 'baja' && cerca, precision };
}

/** Redondeo para consultas efímeras de cercanía (≈ 110 m con 3 decimales, ADR-0018). */
export function redondearCoordenada(valor: number): number {
  const factor = 10 ** P.decimalesConsulta;
  return Math.round(valor * factor) / factor;
}
