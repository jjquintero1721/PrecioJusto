/**
 * Cola local de registros sin conexión (RF-05, EC-10). Cada registro lleva su clave de idempotencia,
 * de modo que los reintentos nunca duplican reportes en el servidor.
 */
import type { NuevoReporteEntrada, ResultadoReporte } from '@pj/contracts';
import { openDB, type IDBPDatabase } from 'idb';
import { api, ErrorApi, SinConexion } from './api';

interface Pendiente {
  clave: string;
  cuerpo: NuevoReporteEntrada;
  descripcion: string;
  encoladoEn: string;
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
  let rechazados = 0;
  for (const p of (await db.getAll('pendientes')) as Pendiente[]) {
    try {
      await api('/reportes', { metodo: 'POST', cuerpo: p.cuerpo, encabezados: { 'idempotency-key': p.clave } });
      await db.delete('pendientes', p.clave);
      enviados++;
    } catch (e) {
      if (e instanceof SinConexion) break;
      if (e instanceof ErrorApi && e.status !== 401 && e.status < 500) {
        await db.delete('pendientes', p.clave);
        rechazados++;
      }
    }
  }
  return { enviados, rechazados, restantes: (await db.count('pendientes')) as number };
}
