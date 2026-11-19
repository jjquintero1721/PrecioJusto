/**
 * Captura de la canasta comparada para la documentación (anexo 1, A1). Requiere el sistema levantado.
 * Uso: pnpm exec tsx tests/sistema/capturas-canasta.ts
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const BASE = process.env['URL_BASE'] ?? 'http://localhost:8080';
const SALIDA = path.resolve(import.meta.dirname, '../../docs/diagramas/render/capturas');
mkdirSync(SALIDA, { recursive: true });

const navegador = await chromium.launch({ channel: 'msedge' });
const contexto = await navegador.newContext({ baseURL: BASE, viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5, locale: 'es-CO', colorScheme: 'light' });
const page = await contexto.newPage();
await page.goto('/#/canasta');
await page.evaluate(() => localStorage.removeItem('pj.canasta'));
await page.reload();
for (const q of ['arroz', 'aceite', 'panela', 'leche', 'huevo']) {
  await page.getByLabel('¿Qué producto buscas?').fill(q);
  await page.locator('.resultados-busqueda button').filter({ hasText: new RegExp(q, 'i') }).first().click();
}
await page.getByLabel('¿Qué producto buscas?').fill('');
await page.locator('.canasta-establecimiento').first().waitFor();
await page.waitForTimeout(1200);
await page.locator('.canasta-establecimiento details').first().evaluate((d) => ((d as HTMLDetailsElement).open = true));
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(SALIDA, 'canasta.png') });
await navegador.close();
