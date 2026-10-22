import 'reflect-metadata';
import cookie from '@fastify/cookie';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModulo } from './app.modulo';
import { FiltroProblemas } from './comun/http';
import { cargarConfig } from './comun/config';
import { crearDb, crearPool, migrar } from './infra/db';

/** Quita la cadena de consulta de las rutas con ubicación antes de registrarlas (ADR-0018, EC-09). */
export function rutaParaBitacora(url: string): string {
  return url.split('?')[0] ?? url;
}

export async function crearAplicacion(): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModulo,
    new FastifyAdapter({ trustProxy: true, logger: false, bodyLimit: 64 * 1024 }),
    { logger: ['error', 'warn', 'log'] },
  );
  await app.register(cookie);
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new FiltroProblemas());
  app.enableShutdownHooks();
  const log = new Logger('HTTP');
  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onResponse', async (req, res) => {
      log.log(`${req.method} ${rutaParaBitacora(req.url)} ${res.statusCode} ${Math.round(res.elapsedTime)}ms`);
    });
  return app;
}

async function principal(): Promise<void> {
  const config = cargarConfig();
  if (config.MIGRAR_AL_INICIAR === 'true') {
    const pool = crearPool(config.DATABASE_URL, 1);
    await migrar(crearDb(pool));
    await pool.end();
  }
  const app = await crearAplicacion();
  await app.listen(config.PUERTO, '0.0.0.0');
  new Logger('Arranque').log(`API escuchando en el puerto ${config.PUERTO}`);
}

if (require.main === module) void principal();
