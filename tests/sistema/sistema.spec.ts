/**
 * Pruebas de sistema de extremo a extremo sobre el despliegue local:
 * PUX-01 (EC-01, medición automatizada), PS-03 (EC-10), PS-04 (EC-08), PS-06 (EC-06), PA-ACC-01 (EC-13) y PS-07 (RF-C09).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { limitarRed, nuevaCuentaEIngresar, primerProducto } from './ayudas';

const SALIDA = path.resolve(import.meta.dirname, '../../docs/evidencias/sistema');
mkdirSync(SALIDA, { recursive: true });

// Productos distintos en cada intento para no chocar con el límite de un reporte por par cada 24 h.
const BUSQUEDAS = ['arroz', 'aceite', 'panela', 'lenteja', 'azúcar', 'café', 'pasta', 'sal', 'detergente', 'papel', 'gaseosa', 'agua', 'atún', 'chocolate', 'harina'];
/** Botones de establecimiento sugeridos por cercanía, p. ej. «Tienda El Cafetal, a 221 m». */
const ESTABLECIMIENTO_CERCANO = /, a \d+ m$/;
const RESULTADOS ='ol[aria-label="Resultados de la comparación"]';

test('PUX-01 EC-01: registrar un precio con red móvil limitada (medición automatizada)', async ({ page }) => {
  await nuevaCuentaEIngresar(page);
  await limitarRed(page);
  const tiempos: Array<{ intento: number; producto: string; segundos: number }> = [];
  for (const [i, q] of BUSQUEDAS.entries()) {
    const inicio = Date.now();
    await page.goto('/#/registrar');
    await page.getByLabel('¿Qué producto buscas?').fill(q);
    await primerProducto(page).click();
    const presentaciones = page.locator('fieldset button.elegible');
    if ((await presentaciones.count()) > 1) await presentaciones.first().click();
    const sugerir = page.getByRole('button', { name: 'Sugerir los más cercanos' });
    if (await sugerir.isVisible()) {
      await sugerir.click();
      await page.getByRole('button', { name: ESTABLECIMIENTO_CERCANO }).first().click();
    }
    await page.getByLabel('Precio en la etiqueta (pesos)').fill(String(3000 + i * 10));
    await page.getByRole('button', { name: 'Registrar precio' }).click();
    await expect(page.locator('.confirmacion')).toContainText(/Gracias|Sin conexión/);
    tiempos.push({ intento: i + 1, producto: q, segundos: (Date.now() - inicio) / 1000 });
    await page.getByRole('button', { name: 'Registrar otro precio' }).click();
  }
  const dentro = tiempos.filter((t) => t.segundos <= 15).length;
  const informe = { tipo: 'medición automatizada (sin tiempo humano de lectura ni de búsqueda visual)', red: '400 ms de latencia, 400 kbit/s', tiempos, dentroDe15s: dentro, total: tiempos.length };
  writeFileSync(path.join(SALIDA, 'pux01-tiempos-registro.json'), `${JSON.stringify(informe, null, 2)}\n`);
  expect(dentro / tiempos.length).toBeGreaterThanOrEqual(0.8);
});

test('PS-03 EC-10: un registro sin conexión se encola y se sincroniza al volver la señal, sin duplicados', async ({ page, context }) => {
  await nuevaCuentaEIngresar(page);
  await page.goto('/#/registrar');
  await page.getByLabel('¿Qué producto buscas?').fill('leche entera');
  await primerProducto(page).click();
  const pres = page.locator('fieldset button.elegible');
  if ((await pres.count()) > 1) await pres.first().click();
  const sugerir = page.getByRole('button', { name: 'Sugerir los más cercanos' });
  if (await sugerir.isVisible()) {
    await sugerir.click();
    await page.getByRole('button', { name: ESTABLECIMIENTO_CERCANO }).first().click();
  }
  await page.getByLabel('Precio en la etiqueta (pesos)').fill('4350');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Registrar precio' }).click();
  await expect(page.locator('.confirmacion')).toContainText('Sin conexión');
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText(/Se enviaron 1 precio/)).toBeVisible({ timeout: 20_000 });
  const token = await page.evaluate(() => (JSON.parse(sessionStorage.getItem('pj.sesion') ?? '{}') as { token: string }).token);
  const aportes = await page.request.get('/api/v1/me/aportes', { headers: { authorization: `Bearer ${token}` } });
  expect(((await aportes.json()) as { reportes: number }).reportes).toBe(1);
});

test('PS-04 EC-08: si el proveedor de teselas falla, la comparación sigue disponible con aviso', async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (r) => r.abort());
  await page.goto('/#/comparar');
  await page.getByLabel('¿Qué producto buscas?').fill('arroz');
  await primerProducto(page).click();
  await expect(page.locator(`${RESULTADOS} > li`).first()).toBeVisible();
  const inicio = Date.now();
  await page.getByRole('button', { name: 'Ver en el mapa' }).click();
  await expect(page.getByText('El mapa no está disponible en este momento')).toBeVisible({ timeout: 8000 });
  const segundos = (Date.now() - inicio) / 1000;
  expect(segundos).toBeLessThanOrEqual(6);
  await expect(page.locator(`${RESULTADOS} > li`).first()).toBeVisible();
  writeFileSync(path.join(SALIDA, 'ps04-mapa-caido.json'), `${JSON.stringify({ avisoEnSegundos: segundos, listaDisponible: true }, null, 2)}\n`);
});

test('PS-06 EC-06: el criterio de orden se declara y el orden respeta el criterio elegido', async ({ page }) => {
  await page.goto('/#/comparar');
  await page.getByLabel('¿Qué producto buscas?').fill('aceite');
  await primerProducto(page).click();
  await expect(page.locator('.criterio')).toContainText('Ordenado por: Precio por L, de menor a mayor');
  const textos = await page.locator(`${RESULTADOS} .por-unidad`).allTextContents();
  const unitarios = textos.filter((t) => t.includes(' por L')).map((t) => Number(t.split(' por ')[0]!.replace(/\D/g, '')));
  expect(unitarios.length).toBeGreaterThan(1);
  expect([...unitarios].sort((a, b) => a - b)).toEqual(unitarios);
});

test('PA-ACC-01 EC-13: sin violaciones críticas ni graves de WCAG 2.2 AA en las vistas principales', async ({ page }) => {
  const resumen: Record<string, unknown> = {};
  const graves: unknown[] = [];
  const auditar = async (nombre: string) => {
    // Las animaciones de entrada dejan opacidades intermedias que falsean el cálculo de contraste.
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    resumen[nombre] = r.violations.map((v) => ({ id: v.id, impacto: v.impact, nodos: v.nodes.length, ayuda: v.help }));
    graves.push(...r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => `${nombre}: ${v.id}`));
  };
  await page.goto('/');
  await auditar('inicio');
  await page.goto('/#/comparar');
  await page.getByLabel('¿Qué producto buscas?').fill('arroz');
  await primerProducto(page).click();
  await expect(page.locator('.criterio')).toBeVisible();
  await auditar('comparacion');
  await nuevaCuentaEIngresar(page);
  await auditar('cuenta');
  await page.goto('/#/registrar');
  await auditar('registro');
  writeFileSync(path.join(SALIDA, 'pa-acc-01-axe.json'), `${JSON.stringify(resumen, null, 2)}\n`);
  expect(graves).toEqual([]);
});

test('PS-07 RF-C09: un comercio paga su plan con tarjeta en el checkout y queda activo', async ({ page }) => {
  // Cuenta de comercio de la semilla; su contraseña de desarrollo está en .env.example.
  const contrasena = process.env['SEMILLA_CONTRASENA_DEMO'] ?? /^SEMILLA_CONTRASENA_DEMO=(.*)$/m.exec(readFileSync(path.resolve(import.meta.dirname, '../../.env.example'), 'utf8'))![1]!.trim();
  const auditar = async () => {
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id)).toEqual([]);
  };
  await page.goto('/#/cuenta');
  await page.getByLabel('Correo electrónico').fill('comercio@preciojusto.test');
  await page.getByLabel('Contraseña', { exact: true }).fill(contrasena);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: 'Plan de comercio' }).click();
  await expect(page.getByRole('heading', { name: 'Plan de tu comercio' })).toBeVisible();
  await auditar();
  await page.getByRole('link', { name: /^(Ampliar mi plan|Pagar otro periodo)$/ }).click();
  await expect(page.getByRole('heading', { name: 'Completa tu suscripción' })).toBeVisible();
  await page.getByRole('radio', { name: /^Tarjeta/ }).check({ force: true });
  const otra = page.getByLabel('Usar otra tarjeta');
  if (await otra.isVisible()) await otra.check();
  await page.getByLabel('Número de la tarjeta').fill('4242424242424242');
  await page.getByLabel('Nombre del titular').fill('Comercio de Prueba');
  await page.getByLabel('Vence (MM/AA)').fill('1230');
  await page.getByLabel('Código de seguridad').fill('123');
  await page.getByLabel('Guardar esta tarjeta para próximos pagos').uncheck();
  await page.getByRole('checkbox', { name: /Acepto los términos/ }).check();
  await auditar();
  await page.getByRole('button', { name: /^Pagar \$/ }).click();
  await expect(page.getByRole('heading', { name: '¡Pago aprobado!' })).toBeVisible({ timeout: 20_000 });
  await auditar();
});
