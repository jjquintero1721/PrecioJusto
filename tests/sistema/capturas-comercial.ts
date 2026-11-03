/**
 * Capturas del sistema integrado para la documentación del corte 3 (AS2-E5, guion de demostración).
 * Requiere el sistema levantado con las semillas recién cargadas (`docker compose up`).
 * Uso: pnpm exec tsx tests/sistema/capturas-comercial.ts
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { CONTRASENA_DEMO } from './ayudas';

const BASE = process.env['URL_BASE'] ?? 'http://localhost:8080';
const SALIDA = path.resolve(import.meta.dirname, '../../docs/diagramas/render/capturas');
mkdirSync(SALIDA, { recursive: true });

const navegador = await chromium.launch({ channel: 'msedge' });

async function sesion(correo: string, ancho: number, alto: number): Promise<Page> {
  const contexto = await navegador.newContext({ baseURL: BASE, viewport: { width: ancho, height: alto }, deviceScaleFactor: 2, locale: 'es-CO', colorScheme: 'light' });
  const page = await contexto.newPage();
  await page.goto('/#/cuenta');
  await page.getByLabel('Correo electrónico').fill(correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(CONTRASENA_DEMO);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('heading', { name: /Hola,/ }).waitFor();
  return page;
}

// Portal del comercio (escritorio).
const comercio = await sesion('comercio@preciojusto.test', 1280, 900);
await comercio.goto('/#/comercio');
await comercio.getByRole('heading', { name: 'Precios oficiales' }).waitFor();
await comercio.waitForTimeout(800);
await comercio.screenshot({ path: path.join(SALIDA, 'mi-comercio.png') });

// Nueva promoción con su vista previa.
await comercio.getByRole('button', { name: 'Nueva promoción' }).click();
await comercio.getByRole('dialog', { name: 'Nueva promoción' }).waitFor();
await comercio.waitForTimeout(500);
await comercio.screenshot({ path: path.join(SALIDA, 'nueva-promocion.png') });
await comercio.keyboard.press('Escape');

// Comparación con el precio del comercio y el bloque de promociones (móvil).
const nombreProducto = await comercio.locator('.oficial-producto').first().textContent();
const termino = (nombreProducto ?? 'arroz').split(' ')[0]!.toLowerCase();
const consumidor = await navegador.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'es-CO', colorScheme: 'light' });
const movil = await consumidor.newPage();
await movil.goto(`/#/comparar?q=${encodeURIComponent(termino)}`);
await movil.getByRole('listitem').getByRole('button').first().click();
await movil.getByRole('region', { name: 'Promociones publicadas por los comercios' }).waitFor();
await movil.getByRole('region', { name: 'Promociones publicadas por los comercios' }).scrollIntoViewIfNeeded();
await movil.waitForTimeout(600);
await movil.screenshot({ path: path.join(SALIDA, 'comparar-promociones.png') });
await movil.getByRole('checkbox', { name: 'Considerar descuentos directos de los comercios' }).check();
// El precio del comercio puede quedar en otra página de la lista: se avanza hasta encontrarlo.
for (let i = 0; i < 6 && (await movil.locator('.etiqueta-oficial').count()) === 0; i++) {
  await movil.getByRole('button', { name: 'Página siguiente' }).click();
  await movil.waitForTimeout(400);
}
await movil.locator('.etiqueta-oficial').first().scrollIntoViewIfNeeded();
await movil.waitForTimeout(600);
await movil.screenshot({ path: path.join(SALIDA, 'comparar-precio-comercio.png') });

// Cola de moderación (escritorio).
const moderador = await sesion('moderador@preciojusto.test', 1280, 900);
await moderador.goto('/#/moderacion');
await moderador.getByRole('heading', { name: 'Cola de moderación' }).waitFor();
await moderador.waitForTimeout(800);
await moderador.screenshot({ path: path.join(SALIDA, 'moderacion.png') });

await navegador.close();
console.log('Capturas en', SALIDA);
