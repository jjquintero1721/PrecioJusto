import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { type Page, expect } from '@playwright/test';

export const CONTRASENA = 'prueba-de-sistema-2026';

/** Contraseña de desarrollo de las cuentas de demostración de la semilla (está en .env.example). */
export const CONTRASENA_DEMO =
  process.env['SEMILLA_CONTRASENA_DEMO'] ?? /^SEMILLA_CONTRASENA_DEMO=(.*)$/m.exec(readFileSync(path.resolve(import.meta.dirname, '../../.env.example'), 'utf8'))![1]!.trim();

/** Crea una cuenta de reportante nueva (el despliegue local verifica automáticamente) e inicia sesión en la PWA. */
export async function nuevaCuentaEIngresar(page: Page): Promise<{ correo: string }> {
  const sufijo = randomUUID().slice(0, 8);
  const correo = `sistema-${sufijo}@preciojusto.test`;
  const r = await page.request.post('/api/v1/auth/registro', {
    data: { correo, contrasena: CONTRASENA, seudonimo: `sistema_${sufijo}`, autorizaciones: { tratamientoDatos: true, versionPolitica: '1.0' } },
  });
  expect(r.status()).toBe(201);
  await page.goto('/#/cuenta');
  await page.getByLabel('Correo electrónico').fill(correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(CONTRASENA);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Hola,/ })).toBeVisible();
  return { correo };
}

/** Perfil de red móvil limitada de EC-01: ≈ 400 kbit/s y 400 ms de latencia (Chrome DevTools Protocol). */
export async function limitarRed(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 50_000 });
}

/** Primer resultado de la búsqueda de productos (dentro de la lista de resultados, no la de establecimientos). */
export function primerProducto(page: Page) {
  return page.getByRole('listitem').getByRole('button').first();
}
