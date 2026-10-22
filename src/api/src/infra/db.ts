import path from 'node:path';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import * as esquema from './esquema';

export type Db = NodePgDatabase<typeof esquema>;
/** Base de datos o transacción: los repositorios aceptan ambas. */
export type Ejecutor = Pick<Db, 'select' | 'insert' | 'update' | 'delete' | 'execute'>;

export const DB = Symbol('DB');
export const POOL = Symbol('POOL');

export function crearPool(url: string, max = 20): Pool {
  return new Pool({ connectionString: url, max });
}

export function crearDb(pool: Pool): Db {
  return drizzle(pool, { schema: esquema });
}

export async function migrar(db: Db): Promise<void> {
  await migrate(db, { migrationsFolder: path.resolve(__dirname, '../../drizzle') });
}
