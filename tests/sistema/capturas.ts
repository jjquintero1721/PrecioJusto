/**
 * Capturas del prototipo para la documentación (MC-E4). Requiere el sistema levantado (`docker compose up`).
 * Uso: pnpm exec tsx tests/sistema/capturas.ts
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { chromium } from '@playwright/test';

const BASE = process.env['URL_BASE'] ?? 'http://localhost:8080';
const SALIDA = path.resolve(import.meta.dirname, '../../docs/diagramas/render/capturas');
mkdirSync(SALIDA, { recursive: true });

const navegador = await chromium.launch({ channel: 'msedge' });
const contexto = await navegador.newContext({
  baseURL: BASE,
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'es-CO',
  permissions: ['geolocation'],
  geolocation: { latitude: 4.5339, longitude: -75.6811, accuracy: 15 },
});
const page = await contexto.newPage();
const resultados = page.getByRole('listitem').getByRole('button');

// Página de inicio.
await page.goto('/');
await page.waitForTimeout(2000);
await page.screenshot({ path: path.join(SALIDA, 'inicio.png') });

// Comparación del aceite por litro cerca del Centro.
await page.goto('/#/comparar');
await page.getByLabel('¿Qué producto buscas?').fill('aceite');
await resultados.first().click();
await page.getByLabel('O elige un barrio').selectOption('barrio Centro');
await page.locator('.criterio').waitFor();
await page.locator('.criterio').scrollIntoViewIfNeeded();
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(SALIDA, 'comparar.png') });

// Mapa complementario.
await page.getByRole('button', { name: 'Ver en el mapa' }).click();
await page.waitForTimeout(3500);
await page.locator('.mapa').scrollIntoViewIfNeeded();
await page.screenshot({ path: path.join(SALIDA, 'mapa.png') });

// Registro con una cuenta nueva de reportante.
const sufijo = randomUUID().slice(0, 8);
const correo = `capturas-${sufijo}@preciojusto.test`;
await page.request.post('/api/v1/auth/registro', {
  data: { correo, contrasena: 'capturas-prototipo-2026', seudonimo: `capturas_${sufijo}`, autorizaciones: { tratamientoDatos: true, versionPolitica: '1.0' } },
});
await page.goto('/#/cuenta');
await page.getByLabel('Correo electrónico').fill(correo);
await page.getByLabel('Contraseña', { exact: true }).fill('capturas-prototipo-2026');
await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
await page.getByRole('heading', { name: /Hola,/ }).waitFor();
await page.goto('/#/registrar');
await page.getByLabel('¿Qué producto buscas?').fill('arroz');
await resultados.first().click();
await page.locator('fieldset button.elegible').first().click();
await page.getByRole('button', { name: 'Sugerir los más cercanos' }).click();
await page.getByRole('button', { name: /, a \d+ m$/ }).first().click();
await page.getByLabel('Precio en la etiqueta (pesos)').fill('4250');
await page.getByRole('button', { name: 'Registrar precio' }).scrollIntoViewIfNeeded();
await page.screenshot({ path: path.join(SALIDA, 'registrar.png') });
await page.getByRole('button', { name: 'Registrar precio' }).click();
await page.locator('.confirmacion').waitFor();
await page.waitForTimeout(800);
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: path.join(SALIDA, 'acuse.png') });

await navegador.close();
console.log(`Capturas en ${SALIDA}`);
