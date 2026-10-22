import { Global, Module, type OnApplicationShutdown, Inject } from '@nestjs/common';
import type { Pool } from 'pg';
import { GuardaAutenticacion, Tokens } from '../comun/auth';
import { CONFIG, cargarConfig, type Config } from '../comun/config';
import { Cifrador, CIFRADOR } from '../comun/cripto';
import { BusEventos } from '../comun/eventos';
import { Reloj, RelojSistema } from '../comun/reloj';
import { crearDb, crearPool, DB, POOL } from './db';

/** Proveedores transversales disponibles para todos los módulos. */
@Global()
@Module({
  providers: [
    { provide: CONFIG, useFactory: () => cargarConfig() },
    { provide: POOL, inject: [CONFIG], useFactory: (c: Config) => crearPool(c.DATABASE_URL) },
    { provide: DB, inject: [POOL], useFactory: (p: Pool) => crearDb(p) },
    { provide: CIFRADOR, inject: [CONFIG], useFactory: (c: Config) => new Cifrador(c.CLAVE_CIFRADO) },
    { provide: Reloj, useClass: RelojSistema },
    BusEventos,
    Tokens,
    GuardaAutenticacion,
  ],
  exports: [CONFIG, POOL, DB, CIFRADOR, Reloj, BusEventos, Tokens, GuardaAutenticacion],
})
export class InfraModulo implements OnApplicationShutdown {
  constructor(@Inject(POOL) private readonly pool: Pool) {}

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }
}
