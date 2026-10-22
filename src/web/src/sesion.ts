import { useSyncExternalStore } from 'react';

export interface DatosSesion {
  token: string;
  usuario: { id: string; rol: 'reportante' | 'comercio' | 'moderador'; seudonimo: string };
}

const CLAVE = 'pj.sesion';
type Oyente = () => void;
const oyentes = new Set<Oyente>();

function leer(): DatosSesion | null {
  try {
    const crudo = sessionStorage.getItem(CLAVE);
    return crudo ? (JSON.parse(crudo) as DatosSesion) : null;
  } catch {
    return null;
  }
}

let actual = leer();

function guardar(s: DatosSesion | null): void {
  actual = s;
  try {
    if (s) sessionStorage.setItem(CLAVE, JSON.stringify(s));
    else sessionStorage.removeItem(CLAVE);
  } catch {
    /* almacenamiento no disponible: la sesión vive solo en memoria */
  }
  for (const o of oyentes) o();
}

export const sesion = {
  token: () => actual?.token ?? null,
  iniciar: (s: DatosSesion) => guardar(s),
  cerrar: () => guardar(null),
  actualizarToken: (token: string) => actual && guardar({ ...actual, token }),
  suscribir: (o: Oyente) => {
    oyentes.add(o);
    return () => oyentes.delete(o);
  },
  obtener: () => actual,
};

export function useSesion(): DatosSesion | null {
  return useSyncExternalStore(sesion.suscribir, sesion.obtener, () => null);
}
