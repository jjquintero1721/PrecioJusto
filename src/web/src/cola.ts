/**
 * Cola local de registros sin conexión (RF-05, EC-10). Cada registro lleva su clave de idempotencia,
 * de modo que los reintentos nunca duplican reportes en el servidor.
 */
import type { NuevoReporteEntrada, ResultadoReporte } from '@pj/contracts';
import { openDB, type IDBPDatabase } from 'idb';
import { api, ErrorApi, SinConexion } from './api';

export interface Pendiente {
  clave: string;
  cuerpo: NuevoReporteEntrada;
  descripcion: string;
  encoladoEn: string;
}

/** Registro que el servidor rechazó al sincronizar (por ejemplo, por una regla de negocio), con su motivo. */
export interface Rechazado {
  descripcion: string;
  motivo: string;
  rechazadoEn: string;
}

const CLAVE_RECHAZADOS = 'pj.cola.rechazados';
/** Evento que avisa a la interfaz que la cola cambió. */
export const EVENTO_COLA = 'pj-cola';
const avisar = () => dispatchEvent(new Event(EVENTO_COLA));

export function rechazados(): Rechazado[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_RECHAZADOS) ?? '[]') as Rechazado[];
  } catch {
    return [];
  }
}

function registrarRechazo(r: Rechazado): void {
  try {
    localStorage.setItem(CLAVE_RECHAZADOS, JSON.stringify([r, ...rechazados()].slice(0, 20)));
  } catch {
    /* sin almacenamiento */
  }
}

export function olvidarRechazados(): void {
  try {
    localStorage.removeItem(CLAVE_RECHAZADOS);
  } catch {
    /* sin almacenamiento */
  }
  avisar();
}

let bd: Promise<IDBPDatabase> | null = null;
const abrir = () => (bd ??= openDB('preciojusto', 1, { upgrade: (db) => db.createObjectStore('pendientes', { keyPath: 'clave' }) }));

export async function enviarOEncolar(cuerpo: NuevoReporteEntrada, descripcion: string): Promise<{ enviado: true; resultado: ResultadoReporte } | { enviado: false }> {
  const clave = crypto.randomUUID();
  try {
    const resultado = await api<ResultadoReporte>('/reportes', { metodo: 'POST', cuerpo, encabezados: { 'idempotency-key': clave } });
    return { enviado: true, resultado };
  } catch (e) {
    if (!(e instanceof SinConexion)) throw e;
    await (await abrir()).put('pendientes', { clave, cuerpo, descripcion, encoladoEn: new Date().toISOString() } satisfies Pendiente);
    avisar();
    return { enviado: false };
  }
}

export async function pendientes(): Promise<Pendiente[]> {
  return (await abrir()).getAll('pendientes') as Promise<Pendiente[]>;
}

/** Envía los registros encolados; los rechazados por reglas de negocio se descartan para no reintentar sin fin. */
export async function sincronizar(): Promise<{ enviados: number; rechazados: number; restantes: number }> {
  const db = await abrir();
  let enviados = 0;
  let rechazadosAhora = 0;
  for (const p of (await db.getAll('pendientes')) as Pendiente[]) {
    try {
      await api('/reportes', { metodo: 'POST', cuerpo: p.cuerpo, encabezados: { 'idempotency-key': p.clave } });
      await db.delete('pendientes', p.clave);
      enviados++;
    } catch (e) {
      if (e instanceof SinConexion) break;
      if (e instanceof ErrorApi && e.status !== 401 && e.status < 500) {
        await db.delete('pendientes', p.clave);
        registrarRechazo({ descripcion: p.descripcion, motivo: e.message, rechazadoEn: new Date().toISOString() });
        rechazadosAhora++;
      }
    }
  }
  avisar();
  return { enviados, rechazados: rechazadosAhora, restantes: await db.count('pendientes') };
}
