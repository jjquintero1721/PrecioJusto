import { Controller, Get, Header, Inject, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { sql } from 'drizzle-orm';
import { CONFIG, cargarConfig } from './comun/config';
import { DB, type Db } from './infra/db';
import { InfraModulo } from './infra/infra.modulo';
import { CanastaModulo } from './modulos/canasta';
import { CatalogoModulo } from './modulos/catalogo';
import { ComercialModulo } from './modulos/comercial';
import { ComparacionModulo } from './modulos/comparacion';
import { EstablecimientosModulo } from './modulos/establecimientos';
import { IdentidadModulo } from './modulos/identidad';
import { ModeracionModulo } from './modulos/moderacion';
import { PreciosModulo } from './modulos/precios';
import { SuscripcionesModulo } from './modulos/suscripciones';
import { documentoOpenApi } from './openapi/documento';

@Controller()
export class OperacionControlador {
  private readonly openapi = documentoOpenApi();

  constructor(@Inject(DB) private readonly db: Db) {}

  @Get('salud')
  async salud() {
    await this.db.execute(sql`SELECT 1`);
    return { estado: 'en_servicio' };
  }

  @Get('openapi.json')
  @Header('Cache-Control', 'public, max-age=300')
  documento() {
    return this.openapi;
  }
}

@Module({
  imports: [
    InfraModulo,
    // Límite general por IP en memoria (ADR-0019); los límites de aportes se aplican en la base de datos.
    ThrottlerModule.forRootAsync({
      inject: [CONFIG],
      useFactory: () => [{ ttl: 60_000, limit: cargarConfig().LIMITE_LECTURAS_POR_MINUTO }],
    }),
    CatalogoModulo,
    EstablecimientosModulo,
    PreciosModulo,
    ComparacionModulo,
    ModeracionModulo,
    IdentidadModulo,
    // Módulos opcionales (ADR-0024, ADR-0028): el núcleo no depende de ellos.
    SuscripcionesModulo,
    ComercialModulo,
    // Ampliación del corte 3 (anexo 1, A1; ADR-0033).
    CanastaModulo,
  ],
  controllers: [OperacionControlador],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModulo {}
