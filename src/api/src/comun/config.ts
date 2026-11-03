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
  /** Vida de la caché de comparaciones de cada réplica (ADR-0022); 0 la desactiva para medir su efecto. */
  CACHE_COMPARACION_MS: z.coerce.number().int().min(0).default(30_000),
  /** Planes de pago de comercios (ADR-0028); se apaga sin afectar el resto de la plataforma. */
  PAGOS_HABILITADOS: z.enum(['true', 'false']).default('true'),
  /** Pasarela de pagos (ADR-0031): `wompi` (entorno de pruebas) si hay llaves de Wompi; si no, el simulador compatible con su API. */
  PASARELA: z.preprocess((v) => (v === '' ? undefined : v), z.enum(['simulada', 'wompi']).optional()),
  /** Secreto con que la pasarela firma sus eventos (ADR-0030). */
  PAGOS_SECRETO_EVENTOS: z.string().min(16).default('secreto-de-eventos-solo-para-la-pasarela-simulada'),
  /** Dirección pública de la PWA, para volver después de pagar. */
  URL_PUBLICA: z.string().url().default('http://localhost:8080'),
  WOMPI_URL_API: z.string().url().default('https://sandbox.wompi.co/v1'),
  WOMPI_LLAVE_PUBLICA: z.string().optional(),
  WOMPI_LLAVE_PRIVADA: z.string().optional(),
  WOMPI_SECRETO_INTEGRIDAD: z.string().optional(),
}).superRefine((c, ctx) => {
  if (pasarelaEfectiva(c) !== 'wompi') return;
  // Proyecto académico: solo se aceptan llaves del entorno de pruebas (R-10).
  if (!c.WOMPI_LLAVE_PUBLICA?.startsWith('pub_test_')) ctx.addIssue({ code: 'custom', path: ['WOMPI_LLAVE_PUBLICA'], message: 'Se requiere una llave pública de pruebas (pub_test_)' });
  if (!c.WOMPI_LLAVE_PRIVADA?.startsWith('prv_test_')) ctx.addIssue({ code: 'custom', path: ['WOMPI_LLAVE_PRIVADA'], message: 'Se requiere una llave privada de pruebas (prv_test_)' });
  if (!c.WOMPI_SECRETO_INTEGRIDAD) ctx.addIssue({ code: 'custom', path: ['WOMPI_SECRETO_INTEGRIDAD'], message: 'Falta el secreto de integridad' });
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

/** Wompi en su entorno de pruebas cuando hay llaves; el simulador solo cuando no las hay (o si se pide). */
export function pasarelaEfectiva(c: Pick<Config, 'PASARELA' | 'WOMPI_LLAVE_PUBLICA'>): 'simulada' | 'wompi' {
  return c.PASARELA ?? (c.WOMPI_LLAVE_PUBLICA ? 'wompi' : 'simulada');
}
