import { z } from 'zod';

const EsquemaConfig = z.object({
  DATABASE_URL: z.string().min(1),
  PUERTO: z.coerce.number().int().default(3000),
  /** Secreto para firmar los tokens de acceso (≥ 32 caracteres). */
  JWT_SECRETO: z.string().min(32),
  /** Clave para cifrar correos y contactos en reposo (64 caracteres hexadecimales = 256 bits). */
  CLAVE_CIFRADO: z.string().regex(/^[0-9a-fA-F]{64}$/),
  MIGRAR_AL_INICIAR: z.enum(['true', 'false']).default('true'),
  /** Incluir los datos sintéticos de demostración en la comparación. */
  MOSTRAR_SINTETICOS: z.enum(['true', 'false']).default('true'),
  /** En desarrollo las cuentas nuevas quedan verificadas y el enlace se registra en la bitácora. */
  VERIFICACION_AUTOMATICA: z.enum(['true', 'false']).default('false'),
  NOMINATIM_URL: z.string().default('https://nominatim.openstreetmap.org'),
  CONTACTO_USER_AGENT: z.string().default('PrecioJusto/0.1 (proyecto academico)'),
  LIMITE_LECTURAS_POR_MINUTO: z.coerce.number().int().default(120),
});

export type Config = z.infer<typeof EsquemaConfig>;

export function cargarConfig(entorno: NodeJS.ProcessEnv = process.env): Config {
  const r = EsquemaConfig.safeParse(entorno);
  if (!r.success) {
    const faltantes = r.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Configuración inválida o incompleta: ${faltantes}. Revise .env (ver .env.example).`);
  }
  return r.data;
}

export const CONFIG = Symbol('CONFIG');
