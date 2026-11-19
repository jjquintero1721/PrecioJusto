import { useSyncExternalStore } from 'react';

export interface DatosSesion {
  /** Token de acceso de corta duración; `null` en una sesión recordada que aún no se ha renovado (sin señal). */
  token: string | null;
  usuario: { id: string; rol: 'reportante' | 'comercio' | 'moderador'; seudonimo: string };
}

/**
 * La sesión sobrevive al cierre de la app (PWA): en `localStorage` se recuerda solo quién inició sesión
 * (identificador, rol y seudónimo, sin credenciales); el token de acceso vive en `sessionStorage` y se
 * renueva con la cookie de renovación (httpOnly) al abrir la app o al volver la señal.
 */
const CLAVE_TOKEN = 'pj.sesion';
const CLAVE_USUARIO = 'pj.usuario';
type Oyente = () => void;
const oyentes = new Set<Oyente>();

function leerJson<T>(almacen: () => Storage, clave: string): T | null {
  try {
    const crudo = almacen().getItem(clave);
    return crudo ? (JSON.parse(crudo) as T) : null;
  } catch {
    return null;
  }
}

function leer(): DatosSesion | null {
  const enPestana = leerJson<DatosSesion>(() => sessionStorage, CLAVE_TOKEN);
  if (enPestana) return enPestana;
  const usuario = leerJson<DatosSesion['usuario']>(() => localStorage, CLAVE_USUARIO);
  return usuario ? { token: null, usuario } : null;
}

let actual = leer();

function escribir(almacen: () => Storage, clave: string, valor: unknown): void {
  try {
    if (valor === null) almacen().removeItem(clave);
    else almacen().setItem(clave, JSON.stringify(valor));
  } catch {
    /* almacenamiento no disponible: la sesión vive solo en memoria */
  }
}

function guardar(s: DatosSesion | null): void {
  actual = s;
  escribir(() => sessionStorage, CLAVE_TOKEN, s?.token ? s : null);
  escribir(() => localStorage, CLAVE_USUARIO, s ? s.usuario : null);
  for (const o of oyentes) o();
}

export const sesion = {
  token: () => actual?.token ?? null,
  /** Hay una sesión iniciada, aunque el token todavía no se haya renovado. */
  activa: () => actual !== null,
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
