import { similitud } from './coincidencia';

export interface Punto {
  lat: number;
  lon: number;
}

export function distanciaMetros(a: Punto, b: Punto): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_008.8 * Math.asin(Math.sqrt(h));
}

export function duplicadosCercanos<T extends { id: string; nombre: string; ubicacion: Punto }>(
  propuesto: { nombre: string; ubicacion: Punto },
  existentes: T[],
): Array<T & { distanciaM: number; similitud: number }> {
  return existentes
    .map((e) => ({ ...e, distanciaM: distanciaMetros(propuesto.ubicacion, e.ubicacion), similitud: similitud(propuesto.nombre, e.nombre) }))
    .filter((e) => e.distanciaM <= 75 && e.similitud >= 0.7)
    .sort((a, b) => a.distanciaM - b.distanciaM);
}

export function verificarCercania(
  dispositivo: Punto,
  establecimiento: Punto,
  precisionM: number,
): { cercaniaVerificada: boolean; precision: 'alta' | 'media' | 'baja' } {
  const precision = precisionM <= 20 ? 'alta' : precisionM <= 100 ? 'media' : 'baja';
  return { cercaniaVerificada: precision !== 'baja' && distanciaMetros(dispositivo, establecimiento) <= 150, precision };
}

export function redondearCoordenada(valor: number): number {
  return Math.round(valor * 1000) / 1000;
}
