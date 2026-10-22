/** Ubicación efímera del dispositivo (ADR-0018): se pide solo cuando el usuario lo indica y no se guarda. */
export interface Posicion {
  lat: number;
  lon: number;
  precisionM: number;
}

export function obtenerUbicacion(tiempoMs = 8000): Promise<Posicion> {
  return new Promise((resolver, rechazar) => {
    if (!('geolocation' in navigator)) {
      rechazar(new Error('Este dispositivo no permite obtener la ubicación'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolver({ lat: p.coords.latitude, lon: p.coords.longitude, precisionM: p.coords.accuracy }),
      (e) => rechazar(new Error(e.code === e.PERMISSION_DENIED ? 'Permiso de ubicación denegado' : 'No se pudo obtener la ubicación')),
      { enableHighAccuracy: true, timeout: tiempoMs, maximumAge: 60_000 },
    );
  });
}

/** Barrios de referencia para quien prefiere no compartir su ubicación (centroides aproximados). */
export const BARRIOS = [
  { nombre: 'Centro', lat: 4.5339, lon: -75.6811 },
  { nombre: 'Granada', lat: 4.5402, lon: -75.6735 },
  { nombre: 'La Castellana', lat: 4.5479, lon: -75.6688 },
  { nombre: 'El Bosque', lat: 4.5283, lon: -75.6906 },
  { nombre: 'La Patria', lat: 4.5235, lon: -75.6742 },
  { nombre: 'Laureles', lat: 4.5455, lon: -75.6603 },
  { nombre: 'Nueva Cecilia', lat: 4.5096, lon: -75.6875 },
  { nombre: 'Puerto Espejo', lat: 4.5049, lon: -75.6969 },
  { nombre: 'La Clarita', lat: 4.517, lon: -75.666 },
  { nombre: 'Los Quindos', lat: 4.5205, lon: -75.6987 },
  { nombre: 'Galán', lat: 4.5381, lon: -75.6933 },
  { nombre: 'El Placer', lat: 4.513, lon: -75.679 },
];
