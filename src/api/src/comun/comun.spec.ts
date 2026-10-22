import { describe, expect, it } from 'vitest';
import { rutaParaBitacora } from '../main';
import { prefijoRed } from '../modulos/identidad';
import { documentoOpenApi, RUTAS } from '../openapi/documento';
import { CacheTtl } from './cache';
import { cargarConfig } from './config';
import { Cifrador, hashContrasena, huella, verificarContrasena } from './cripto';

describe('Componentes comunes de la API', () => {
  it('PU-API-01 el hash Argon2id verifica la contraseña correcta y rechaza otras o formatos inválidos', async () => {
    const h = await hashContrasena('una contraseña larga');
    expect(h.startsWith('argon2id$')).toBe(true);
    expect(await verificarContrasena('una contraseña larga', h)).toBe(true);
    expect(await verificarContrasena('otra', h)).toBe(false);
    expect(await verificarContrasena('x', 'formato-invalido')).toBe(false);
  });

  it('PU-API-02 el cifrado AES-256-GCM es reversible, no determinista y detecta alteraciones', () => {
    const c = new Cifrador('b'.repeat(64));
    const a = c.cifrar('persona@correo.test');
    expect(c.descifrar(a)).toBe('persona@correo.test');
    expect(c.cifrar('persona@correo.test')).not.toBe(a);
    const [iv, etiqueta, datos] = a.split('.');
    const alterado = [iv, etiqueta, Buffer.from('xxxx').toString('base64') + datos].join('.');
    expect(() => c.descifrar(alterado)).toThrow();
  });

  it('PU-API-03 la huella normaliza mayúsculas y espacios', () => {
    expect(huella(' Persona@Correo.TEST ')).toBe(huella('persona@correo.test'));
  });

  it('PU-API-04 el prefijo de red agrupa por /24 (IPv4) o /48 (IPv6) sin guardar la IP', () => {
    expect(prefijoRed('190.25.10.4')).toBe(prefijoRed('190.25.10.200'));
    expect(prefijoRed('190.25.10.4')).not.toBe(prefijoRed('190.25.11.4'));
    expect(prefijoRed('::ffff:190.25.10.4')).toBe(prefijoRed('190.25.10.9'));
    expect(prefijoRed('2800:e2:1::1')).toBe(prefijoRed('2800:e2:1:ff::7'));
    expect(prefijoRed('190.25.10.4')).not.toContain('190');
  });

  it('PU-API-05 la bitácora nunca recibe la cadena de consulta (coordenadas)', () => {
    expect(rutaParaBitacora('/api/v1/comparaciones/cercanos?lat=4.53&lon=-75.68')).toBe('/api/v1/comparaciones/cercanos');
    expect(rutaParaBitacora('/api/v1/salud')).toBe('/api/v1/salud');
  });

  it('PU-API-06 la caché caduca por TTL, se puede vaciar y respeta su tamaño máximo', () => {
    const c = new CacheTtl<number>(1000, 2);
    c.guardar('a', 1, 0);
    expect(c.obtener('a', 999)).toBe(1);
    expect(c.obtener('a', 1000)).toBeUndefined();
    c.guardar('a', 1, 0);
    c.guardar('b', 2, 0);
    c.guardar('c', 3, 0);
    expect(c.obtener('a', 1)).toBeUndefined();
    expect(c.obtener('c', 1)).toBe(3);
    c.vaciar();
    expect(c.obtener('c', 1)).toBeUndefined();
  });

  it('PU-API-07 la configuración exige secretos y rechaza claves de cifrado inválidas', () => {
    expect(() => cargarConfig({})).toThrow(/DATABASE_URL/);
    const valida = { DATABASE_URL: 'postgres://x', JWT_SECRETO: 's'.repeat(32), CLAVE_CIFRADO: 'c'.repeat(64) };
    expect(cargarConfig(valida).PUERTO).toBe(3000);
    expect(() => cargarConfig({ ...valida, CLAVE_CIFRADO: 'corta' })).toThrow(/CLAVE_CIFRADO/);
  });

  it('PU-API-08 el documento OpenAPI 3.1 describe todas las rutas, con seguridad y errores RFC 9457', () => {
    const doc = documentoOpenApi() as { openapi: string; paths: Record<string, Record<string, { security?: unknown; responses: Record<string, unknown> }>> };
    expect(doc.openapi).toBe('3.1.0');
    expect(RUTAS.every((r) => doc.paths[r.ruta]?.[r.metodo])).toBe(true);
    expect(doc.paths['/reportes']!['post']!.security).toEqual([{ bearer: [] }]);
    expect(Object.keys(doc.paths['/reportes']!['post']!.responses)).toEqual(expect.arrayContaining(['201', '429']));
  });
});
