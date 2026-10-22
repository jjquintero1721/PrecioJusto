import 'reflect-metadata';
import cookie from '@fastify/cookie';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModulo } from './app.modulo';
import { cargarConfig } from './comun/config';
import { FiltroProblemas } from './comun/http';
import { crearDb, crearPool, migrar } from './infra/db';

/** Quita la cadena de consulta de las rutas antes de registrarlas: las coordenadas nunca llegan a la bitácora (ADR-0018, EC-09). */
export function rutaParaBitacora(url: string): string {
  return url.split('?')[0] ?? url;
}

export function crearAdaptador(): FastifyAdapter {
  return new FastifyAdapter({ trustProxy: true, logger: false, bodyLimit: 64 * 1024 });
}

/** Configuración común de la aplicación, compartida con las pruebas de integración. */
export async function configurarAplicacion(app: NestFastifyApplication, registrarBitacora: (linea: string) => void): Promise<void> {
  await app.register(cookie);
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new FiltroProblemas());
  app
    .getHttpAdapter()
    .getInstance()
    .addHook('onResponse', async (req, res) => {
      registrarBitacora(`${req.method} ${rutaParaBitacora(req.url)} ${res.statusCode} ${Math.round(res.elapsedTime)}ms`);
    });
}

async function principal(): Promise<void> {
  const config = cargarConfig();
  if (config.MIGRAR_AL_INICIAR === 'true') {
    const pool = crearPool(config.DATABASE_URL, 1);
    await migrar(crearDb(pool));
    await pool.end();
  }
  const app = await NestFactory.create<NestFastifyApplication>(AppModulo, crearAdaptador(), { logger: ['error', 'warn', 'log'] });
  const log = new Logger('HTTP');
  await configurarAplicacion(app, (linea) => log.log(linea));
  app.enableShutdownHooks();
  await app.listen(config.PUERTO, '0.0.0.0');
  new Logger('Arranque').log(`API escuchando en el puerto ${config.PUERTO}`);
}

if (require.main === module) void principal();
