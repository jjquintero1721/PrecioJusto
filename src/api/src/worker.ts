/**
 * Trabajador de tareas diferidas (ADR-0004, ADR-0014): misma imagen que la API, rol distinto.
 * Usa pg-boss, una cola sobre la misma base PostgreSQL (sin broker externo).
 */
import 'reflect-metadata';
import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { sql } from 'drizzle-orm';
import { PgBoss } from 'pg-boss';
import { cargarConfig } from './comun/config';
import { Reloj } from './comun/reloj';
import { DB, type Db } from './infra/db';
import { InfraModulo } from './infra/infra.modulo';
import { ComercialModulo } from './modulos/comercial';
import { ConfianzaModulo, ConfianzaServicio } from './modulos/confianza';
import { PreciosModulo, ProyectorPrecioVigente } from './modulos/precios';
import { SuscripcionesModulo, SuscripcionesServicio } from './modulos/suscripciones';

// El módulo comercial registra su fuente de evidencias oficiales: sin él, el recálculo descartaría los precios oficiales (ADR-0012).
@Module({ imports: [InfraModulo, PreciosModulo, ConfianzaModulo, SuscripcionesModulo, ComercialModulo] })
export class WorkerModulo {}

export const TAREAS = {
  decaimiento: { cron: '*/15 * * * *', descripcion: 'Recalcula estados por el paso del tiempo' },
  reputacion: { cron: '5 * * * *', descripcion: 'Recalcula la reputación derivada de los reportantes' },
  independencia: { cron: '30 3 * * *', descripcion: 'Agrupa cuentas no independientes (RN-08)' },
  suscripciones: { cron: '*/15 * * * *', descripcion: 'Vence suscripciones y concilia pagos pendientes (ADR-0029)' },
} as const;

/** Recalcula los pares cuya proyección puede haber cambiado de estado por el decaimiento temporal. */
export async function recalcularDecaimiento(db: Db, proyector: ProyectorPrecioVigente, ahora: Date): Promise<number> {
  const pares = await db.execute<{ presentacion_id: string; establecimiento_id: string }>(sql`
    SELECT presentacion_id, establecimiento_id FROM precio_vigente
    WHERE estado <> 'no_vigente' AND actualizado_en < ${new Date(ahora.getTime() - 10 * 60_000)}`);
  for (const p of pares.rows) {
    await db.transaction((tx) => proyector.recalcular(tx, p.presentacion_id, p.establecimiento_id, ahora));
  }
  return pares.rows.length;
}

async function principal(): Promise<void> {
  const log = new Logger('Worker');
  const config = cargarConfig();
  const app = await NestFactory.createApplicationContext(WorkerModulo, { logger: ['error', 'warn', 'log'] });
  const db = app.get<Db>(DB);
  const proyector = app.get(ProyectorPrecioVigente);
  const confianza = app.get(ConfianzaServicio);
  const reloj = app.get(Reloj);

  const boss = new PgBoss(config.DATABASE_URL);
  boss.on('error', (e) => log.error(e));
  await boss.start();
  for (const [nombre, t] of Object.entries(TAREAS)) {
    await boss.createQueue(nombre);
    await boss.schedule(nombre, t.cron);
  }
  await boss.work('decaimiento', async () => log.log(`Decaimiento: ${await recalcularDecaimiento(db, proyector, reloj.ahora())} pares`));
  await boss.work('reputacion', async () => log.log(`Reputación: ${await confianza.recalcularReputaciones(reloj.ahora())} cuentas`));
  await boss.work('independencia', async () => {
    const pares = await confianza.detectarGruposNoIndependientes();
    for (const p of pares) await db.transaction((tx) => proyector.recalcular(tx, p.presentacionId, p.establecimientoId, reloj.ahora()));
    log.log(`Independencia: ${pares.length} pares recalculados`);
  });
  const suscripciones = app.get(SuscripcionesServicio);
  await boss.work('suscripciones', async () => {
    if (!suscripciones.habilitado) return;
    const r = await suscripciones.tareaPeriodica();
    log.log(`Suscripciones: ${r.vencidas} vencidas, ${r.conciliados} pagos conciliados, ${r.abandonados} abandonados`);
  });
  log.log('Trabajador iniciado');

  const detener = async () => {
    await boss.stop();
    await app.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => void detener());
  process.on('SIGINT', () => void detener());
}

if (require.main === module) void principal();
