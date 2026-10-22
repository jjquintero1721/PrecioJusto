/**
 * Entorno de pruebas de integración: PostgreSQL + PostGIS real en un contenedor efímero (Testcontainers),
 * la aplicación completa con un reloj controlable y utilidades para crear datos de prueba.
 */
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { normalizarNombre, type Unidad } from '@pj/domain';
import { AppModulo } from '../app.modulo';
import { hashContrasena, huella } from '../comun/cripto';
import { Cifrador } from '../comun/cripto';
import { Reloj } from '../comun/reloj';
import { crearDb, crearPool, migrar, type Db } from '../infra/db';
import * as t from '../infra/esquema';
import { configurarAplicacion, crearAdaptador } from '../main';

export class RelojPrueba extends Reloj {
  private actual = new Date('2026-10-21T15:00:00Z');
  ahora(): Date {
    return new Date(this.actual);
  }
  fijar(fecha: Date): void {
    this.actual = new Date(fecha);
  }
  avanzarDias(dias: number): void {
    this.actual = new Date(this.actual.getTime() + dias * 86_400_000);
  }
}

export const CONTRASENA = 'contrasena-de-prueba-123';
export const CLAVE = 'a'.repeat(64);

export interface Entorno {
  app: NestFastifyApplication;
  db: Db;
  reloj: RelojPrueba;
  bitacora: string[];
  contenedor: StartedPostgreSqlContainer;
  cerrar(): Promise<void>;
}

export async function levantarEntorno(): Promise<Entorno> {
  const contenedor = await new PostgreSqlContainer('postgis/postgis:16-3.4-alpine').withDatabase('pj').withUsername('pj').withPassword('pj').start();
  Object.assign(process.env, {
    DATABASE_URL: contenedor.getConnectionUri(),
    JWT_SECRETO: 'secreto-de-pruebas-de-integracion-con-32-caracteres',
    CLAVE_CIFRADO: CLAVE,
    MIGRAR_AL_INICIAR: 'false',
    MOSTRAR_SINTETICOS: 'true',
    VERIFICACION_AUTOMATICA: 'true',
    LIMITE_LECTURAS_POR_MINUTO: '100000',
  });
  const pool = crearPool(contenedor.getConnectionUri(), 5);
  const db = crearDb(pool);
  await migrar(db);

  const reloj = new RelojPrueba();
  const modulo = await Test.createTestingModule({ imports: [AppModulo] }).overrideProvider(Reloj).useValue(reloj).compile();
  const app = modulo.createNestApplication<NestFastifyApplication>(crearAdaptador(), { logger: ['error'] });
  const bitacora: string[] = [];
  await configurarAplicacion(app, (l) => bitacora.push(l));
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return {
    app,
    db,
    reloj,
    bitacora,
    contenedor,
    async cerrar() {
      await app.close();
      await pool.end();
      await contenedor.stop();
    },
  };
}

/** Petición HTTP en proceso (sin red) mediante `inject` de Fastify. */
export async function pedir(
  e: Entorno,
  metodo: 'GET' | 'POST' | 'DELETE',
  url: string,
  opciones: { cuerpo?: unknown; token?: string; encabezados?: Record<string, string> } = {},
) {
  const r = await e.app.inject({
    method: metodo,
    url: `/api/v1${url}`,
    payload: opciones.cuerpo as Record<string, unknown> | undefined,
    headers: { ...(opciones.token ? { authorization: `Bearer ${opciones.token}` } : {}), ...opciones.encabezados },
  });
  return { status: r.statusCode, cuerpo: r.body ? JSON.parse(r.body) : null, encabezados: r.headers };
}

export async function crearCategoria(db: Db, tipoVigencia: 'fresco' | 'empacado' = 'empacado') {
  const [c] = await db.insert(t.categoria).values({ nombre: `cat-${randomUUID()}`, tipoVigencia }).returning();
  return c!;
}

export async function crearProducto(db: Db, nombre: string, presentaciones: Array<{ cantidad: number; unidad: Unidad }>, tipoVigencia: 'fresco' | 'empacado' = 'empacado') {
  const cat = await crearCategoria(db, tipoVigencia);
  const [p] = await db.insert(t.producto).values({ categoriaId: cat.id, nombre, nombreNormalizado: normalizarNombre(nombre), estado: 'activo' }).returning();
  const pres = [];
  for (const x of presentaciones) {
    const [f] = await db.insert(t.presentacion).values({ productoId: p!.id, cantidad: x.cantidad, unidad: x.unidad, descripcion: `${nombre} ${x.cantidad} ${x.unidad}` }).returning();
    pres.push(f!);
  }
  return { producto: p!, presentaciones: pres, categoria: cat };
}

export async function crearEstablecimiento(db: Db, nombre: string, lat: number, lon: number) {
  const [e] = await db.insert(t.establecimiento).values({ nombre, nombreNormalizado: normalizarNombre(nombre), tipo: 'tienda', lat, lon, estado: 'activo' }).returning();
  return e!;
}

let cuentas = 0;
/** Crea una cuenta verificada con historial (para fijar su peso de reputación) y devuelve su token. */
export async function crearCuenta(
  e: Entorno,
  opciones: { rol?: 'reportante' | 'comercio' | 'moderador'; diasAntiguedad?: number; aceptados?: number; redPrefijo?: string; creadaEn?: Date } = {},
) {
  cuentas += 1;
  const correo = `cuenta${cuentas}-${randomUUID().slice(0, 8)}@prueba.test`;
  const cifrador = new Cifrador(CLAVE);
  const [u] = await e.db
    .insert(t.usuario)
    .values({
      seudonimo: `cuenta_${cuentas}_${randomUUID().slice(0, 6)}`,
      correoHash: huella(correo),
      correoCifrado: cifrador.cifrar(correo),
      contrasenaHash: await hashContrasena(CONTRASENA),
      rol: opciones.rol ?? 'reportante',
      verificado: true,
      redPrefijo: opciones.redPrefijo ?? null,
      creadoEn: opciones.creadaEn ?? new Date(e.reloj.ahora().getTime() - (opciones.diasAntiguedad ?? 30) * 86_400_000),
    })
    .returning();
  await e.db.insert(t.reputacion).values({ usuarioId: u!.id, aceptados: opciones.aceptados ?? 0 });
  const r = await pedir(e, 'POST', '/auth/sesion', { cuerpo: { correo, contrasena: CONTRASENA } });
  return { id: u!.id, token: r.cuerpo.acceso as string, correo };
}

export function reporte(presentacionId: string, establecimientoId: string, valorCop: number, observadoEn: Date, extra: Record<string, unknown> = {}) {
  return { presentacionId, establecimientoId, valorCop, observadoEn: observadoEn.toISOString(), cercaniaVerificada: true, ...extra };
}

export async function reportar(e: Entorno, token: string, cuerpo: unknown, clave = randomUUID()) {
  return pedir(e, 'POST', '/reportes', { cuerpo, token, encabezados: { 'idempotency-key': clave } });
}
