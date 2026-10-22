import { argon2, createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon2Async = promisify(argon2);
// Parámetros mínimos recomendados por OWASP para Argon2id (19 MiB, 2 iteraciones, 1 hilo).
const PARAMETROS = { parallelism: 1, tagLength: 32, memory: 19_456, passes: 2 } as const;

export async function hashContrasena(contrasena: string): Promise<string> {
  const nonce = randomBytes(16);
  const hash = await argon2Async('argon2id', { message: contrasena, nonce, ...PARAMETROS });
  return `argon2id$${nonce.toString('base64')}$${hash.toString('base64')}`;
}

export async function verificarContrasena(contrasena: string, almacenado: string): Promise<boolean> {
  const [algoritmo, nonce, esperado] = almacenado.split('$');
  if (algoritmo !== 'argon2id' || !nonce || !esperado) return false;
  const hash = await argon2Async('argon2id', { message: contrasena, nonce: Buffer.from(nonce, 'base64'), ...PARAMETROS });
  const objetivo = Buffer.from(esperado, 'base64');
  return hash.length === objetivo.length && timingSafeEqual(hash, objetivo);
}

/** Huella no reversible para búsquedas por igualdad (correo, contacto, red). */
export function huella(texto: string): string {
  return createHash('sha256').update(texto.trim().toLowerCase()).digest('hex');
}

/** Cifrado AES-256-GCM de datos personales en reposo (ADR-0020). */
export class Cifrador {
  private readonly clave: Buffer;

  constructor(claveHex: string) {
    this.clave = Buffer.from(claveHex, 'hex');
  }

  cifrar(texto: string): string {
    const iv = randomBytes(12);
    const cifra = createCipheriv('aes-256-gcm', this.clave, iv);
    const datos = Buffer.concat([cifra.update(texto, 'utf8'), cifra.final()]);
    return [iv, cifra.getAuthTag(), datos].map((b) => b.toString('base64')).join('.');
  }

  descifrar(paquete: string): string {
    const [iv, etiqueta, datos] = paquete.split('.').map((p) => Buffer.from(p, 'base64'));
    const descifra = createDecipheriv('aes-256-gcm', this.clave, iv!);
    descifra.setAuthTag(etiqueta!);
    return Buffer.concat([descifra.update(datos!), descifra.final()]).toString('utf8');
  }
}

export const CIFRADOR = Symbol('CIFRADOR');
