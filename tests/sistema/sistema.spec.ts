/**
 * Pruebas de sistema de extremo a extremo sobre el despliegue local:
 * PUX-01 (EC-01, medición automatizada), PS-03 (EC-10), PS-04 (EC-08), PS-06 (EC-06), PA-ACC-01 (EC-13), PS-07 (RF-C09), PS-08 (RF-C01 a RF-C03, EC-02), PS-10 (canasta comparada, anexo 1 A1), PS-11 (EC-10 abriendo la app sin señal), PS-12 (altas, moderación y reportes) y PS-13 (directorio, historial y datos de la cuenta).
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CONTRASENA, CONTRASENA_DEMO, limitarRed, nuevaCuentaEIngresar, primerProducto } from './ayudas';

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
    await page.getByRole('button', { name: 'Siguiente' }).click();
    const sugerir = page.getByRole('button', { name: 'Sugerir los más cercanos' });
    if (await sugerir.isVisible()) {
      await sugerir.click();
      await page.getByRole('button', { name: ESTABLECIMIENTO_CERCANO }).first().click();
    }
    await page.getByRole('button', { name: 'Siguiente' }).click();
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
  await page.getByRole('button', { name: 'Siguiente' }).click();
  const sugerir = page.getByRole('button', { name: 'Sugerir los más cercanos' });
  if (await sugerir.isVisible()) {
    await sugerir.click();
    await page.getByRole('button', { name: ESTABLECIMIENTO_CERCANO }).first().click();
  }
  await page.getByRole('button', { name: 'Siguiente' }).click();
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
  const auditar = async () => {
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id)).toEqual([]);
  };
  await page.goto('/#/cuenta');
  await page.getByLabel('Correo electrónico').fill('comercio@preciojusto.test');
  await page.getByLabel('Contraseña', { exact: true }).fill(CONTRASENA_DEMO);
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

test('PS-08 RF-C01 a RF-C03: un comercio reclama su local, un moderador lo verifica y su precio y promoción llegan a la comparación', async ({ page, request }) => {
  const auditar = async () => {
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id)).toEqual([]);
  };
  // 1. Registro como comercio desde la PWA.
  const sufijo = randomUUID().slice(0, 8);
  await page.goto('/#/cuenta?tipo=comercio');
  await expect(page.getByRole('heading', { name: 'Crear cuenta de comercio' })).toBeVisible();
  await page.getByLabel('Correo electrónico').fill(`comercio-${sufijo}@preciojusto.test`);
  await page.getByLabel('Contraseña', { exact: true }).fill(CONTRASENA);
  await page.getByLabel(/^Nombre de contacto/).fill(`tienda_${sufijo}`);
  await page.getByRole('checkbox', { name: /autorizo el tratamiento/i }).check();
  await page.getByRole('button', { name: 'Crear mi cuenta' }).click();
  await expect(page.getByRole('heading', { name: /Hola,/ })).toBeVisible();

  // 2. Reclamo de un establecimiento libre (cada ejecución toma otro).
  await page.getByRole('link', { name: 'Mi comercio' }).first().click();
  await page.getByRole('button', { name: 'Reclamar mi establecimiento' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Reclamar un establecimiento' });
  let nombre = '';
  for (let i = 0; i < 10 && !nombre; i++) {
    const opcion = dialogo.getByRole('listitem').getByRole('button').nth(i);
    const candidato = (await opcion.locator('span').first().textContent()) ?? '';
    await opcion.click();
    await dialogo.getByLabel('¿Cómo podemos comprobarlo?').fill('NIT 900123456 en el RUT del negocio');
    await dialogo.getByRole('button', { name: 'Enviar reclamo' }).click();
    const ocupado = dialogo.getByText('ya tiene un reclamo');
    await expect(page.getByText('Recibimos tu reclamo').or(ocupado)).toBeVisible();
    if (await ocupado.isVisible()) await dialogo.getByRole('button', { name: 'Cambiar' }).click();
    else nombre = candidato;
  }
  expect(nombre).not.toBe('');
  await expect(page.getByText('En verificación')).toBeVisible();
  await auditar();

  // 3. Un moderador verifica el reclamo (ADR-0027); con un contexto HTTP aparte para no tocar la sesión del navegador.
  const sesion = await request.post('/api/v1/auth/sesion', { data: { correo: 'moderador@preciojusto.test', contrasena: CONTRASENA_DEMO } });
  const { acceso } = (await sesion.json()) as { acceso: string };
  const autorizacion = { authorization: `Bearer ${acceso}` };
  const casos = (await (await request.get('/api/v1/moderacion/casos', { headers: autorizacion })).json()) as { items: Array<{ id: string; tipo: string; motivo: string }> };
  const caso = casos.items.find((c) => c.tipo === 'reclamo_comercio' && c.motivo.includes(nombre));
  expect(caso).toBeDefined();
  expect((await request.post(`/api/v1/moderacion/casos/${caso!.id}/decision`, { headers: autorizacion, data: { accion: 'verificar' } })).status()).toBeLessThan(300);

  // 4. Precio oficial y promoción.
  await page.reload();
  await expect(page.getByText('Verificado', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Publicar precio' }).click();
  const publicar = page.getByRole('dialog', { name: 'Publicar un precio' });
  await publicar.getByLabel('¿Qué producto buscas?').fill('arroz');
  await publicar.getByRole('listitem').getByRole('button').first().click();
  await publicar.locator('fieldset.presentaciones button.chip').first().click();
  await publicar.getByLabel('Precio de venta en pesos').fill('4100');
  await publicar.getByRole('button', { name: 'Publicar precio' }).click();
  await expect(page.getByText(/^Publicado:/)).toBeVisible();
  await page.getByRole('button', { name: 'Nueva promoción' }).click();
  await page.getByRole('dialog', { name: 'Nueva promoción' }).getByRole('button', { name: 'Publicar promoción' }).click();
  await expect(page.getByText('Promoción publicada.')).toBeVisible();
  await expect(page.getByText('10 % de descuento')).toBeVisible();
  await auditar();

  // 5. EC-02: la comparación muestra el precio del comercio y la promoción en su bloque aparte (RN-C12).
  await page.goto('/#/comparar?q=arroz');
  await primerProducto(page).click();
  const promociones = page.getByRole('region', { name: 'Promociones publicadas por los comercios' });
  await expect(promociones.getByText(nombre)).toBeVisible();
  await page.getByRole('checkbox', { name: 'Considerar descuentos directos de los comercios' }).check();
  await expect(page.getByText(/con los descuentos directos vigentes/)).toBeVisible();
  await auditar();
});

test('PS-10 A1: canasta comparada con faltantes señalados, criterio declarado y sin violaciones de accesibilidad', async ({ page }) => {
  await page.goto('/#/canasta');
  await page.evaluate(() => localStorage.removeItem('pj.canasta'));
  await page.reload();
  for (const q of ['arroz', 'aceite', 'panela', 'leche']) {
    // Espera a que la búsqueda muestre el producto pedido (la lista anterior sigue visible mientras tanto).
    await page.getByLabel('¿Qué producto buscas?').fill(q);
    await page.locator('.resultados-busqueda button').filter({ hasText: new RegExp(q, 'i') }).first().click();
  }
  await expect(page.getByRole('heading', { name: /Tu canasta \(4 de 20\)/ })).toBeVisible();
  await expect(page.locator('.criterio')).toContainText('Más productos disponibles primero');
  const establecimientos = page.locator('.canasta-establecimiento');
  await expect(establecimientos.first()).toBeVisible();

  // Cada resultado declara su cobertura; los faltantes se listan y no suman al total (RN-K03).
  // Espera la comparación de los 4 productos (la anterior, de 3, se muestra mientras llega).
  await expect
    .poll(async () => (await page.locator('.canasta-establecimiento .por-unidad').allTextContents()).every((t) => /canasta completa|\d de 4 productos/.test(t)))
    .toBe(true);
  const conFaltantes = page.locator('.canasta-establecimiento').filter({ has: page.locator('.canasta-faltantes') });
  if ((await conFaltantes.count()) > 0) await expect(conFaltantes.first().locator('.canasta-faltantes')).toContainText('no suman al total');

  // La canasta sobrevive a la recarga porque vive en el dispositivo (ADR-0033).
  await page.reload();
  await expect(page.getByRole('heading', { name: /Tu canasta \(4 de 20\)/ })).toBeVisible();

  await page.getByRole('radio', { name: 'Menor total' }).check();
  await expect(page.locator('.criterio')).toContainText('Menor total primero');

  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  writeFileSync(path.join(SALIDA, 'ps10-canasta-axe.json'), `${JSON.stringify(r.violations.map((v) => ({ id: v.id, impacto: v.impact, nodos: v.nodes.length })), null, 2)}\n`);
  expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id)).toEqual([]);
});

test('PS-11 EC-10: la app se abre sin señal, conserva la sesión, busca y sugiere tiendas desde el dispositivo, y sincroniza al volver la señal', async ({ context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 4.5339, longitude: -75.6811 });
  // Con señal: ingresar y dejar que la app guarde el catálogo y las tiendas en el dispositivo.
  const primera = await context.newPage();
  await nuevaCuentaEIngresar(primera);
  await primera.goto('/#/registrar');
  await expect.poll(() => primera.evaluate(() => !!localStorage.getItem('pj.catalogo') && !!localStorage.getItem('pj.establecimientos'))).toBe(true);
  await expect.poll(() => primera.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await primera.close();

  // Sin señal: se abre la app de nuevo (otra pestaña, sin el token de la anterior).
  await context.setOffline(true);
  const page = await context.newPage();
  await page.goto('/#/registrar');
  await expect(page.getByRole('heading', { name: 'Registrar un precio' })).toBeVisible();
  await expect(page.getByText('Necesitas una cuenta con seudónimo')).toHaveCount(0);
  await page.getByLabel('¿Qué producto buscas?').fill('panela');
  await expect(page.locator('.buscador .ayuda')).toContainText('Sin señal');
  await primerProducto(page).click();
  const pres = page.locator('fieldset button.elegible');
  if ((await pres.count()) > 1) await pres.first().click();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  const sugerir = page.getByRole('button', { name: 'Sugerir los más cercanos' });
  if (await sugerir.isVisible()) {
    await sugerir.click();
    await page.getByRole('button', { name: ESTABLECIMIENTO_CERCANO }).first().click();
  }
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByLabel('Precio en la etiqueta (pesos)').fill('4900');
  await page.getByRole('button', { name: 'Registrar precio' }).click();
  await expect(page.locator('.confirmacion')).toContainText('Sin conexión');
  await expect(page.locator('.cola-pendientes')).toContainText('Sin señal');

  // Vuelve la señal: la sesión se renueva con la cookie y la cola se envía sin duplicados.
  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText(/Se enviaron 1 precio/)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.cola-pendientes')).toHaveCount(0);
  const token = await page.evaluate(() => (JSON.parse(sessionStorage.getItem('pj.sesion') ?? '{}') as { token: string }).token);
  const aportes = await page.request.get('/api/v1/me/aportes', { headers: { authorization: `Bearer ${token}` } });
  expect(((await aportes.json()) as { reportes: number }).reportes).toBe(1);
});

test('PS-12 RF-09, RF-11, RF-13 y RF-14: un reportante agrega una tienda y un producto, registra su precio y el moderador los revisa', async ({ page, context, browser }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 4.5912, longitude: -75.6602 });
  const sufijo = randomUUID().slice(0, 6);
  await nuevaCuentaEIngresar(page);
  await page.goto('/#/registrar');

  // RF-11: el producto no existe; se propone y se usa de inmediato.
  await page.getByRole('button', { name: '¿No está el producto? Propónlo' }).click();
  const dialogoProducto = page.getByRole('dialog', { name: 'Proponer un producto' });
  await dialogoProducto.getByLabel('Nombre del producto').fill(`Arepa de chócolo ${sufijo}`);
  await dialogoProducto.getByLabel('Categoría').selectOption({ index: 1 });
  await dialogoProducto.getByLabel('Contenido').fill('5');
  await dialogoProducto.getByLabel('Unidad', { exact: true }).selectOption('und');
  await dialogoProducto.getByRole('button', { name: 'Proponer producto' }).click();
  const productoNuevo = `Arepa de chócolo ${sufijo}`;
  await expect(page.locator('.elegido').first()).toContainText(productoNuevo);

  // RF-09: la tienda no está; se agrega con la ubicación del dispositivo.
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: '¿No encuentras la tienda? Agrégala' }).click();
  const dialogoTienda = page.getByRole('dialog', { name: 'Agregar una tienda' });
  await dialogoTienda.getByLabel('Nombre de la tienda').fill(`Tienda La Esquina ${sufijo}`);
  await dialogoTienda.getByRole('button', { name: 'Usar mi ubicación (estoy en la tienda)' }).click();
  await dialogoTienda.getByRole('button', { name: 'Agregar tienda' }).click();
  await expect(page.locator('.elegido').first()).toContainText(`Tienda La Esquina ${sufijo}`);

  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByLabel('Precio en la etiqueta (pesos)').fill('3500');
  await page.getByRole('button', { name: 'Registrar precio' }).click();
  await expect(page.locator('.confirmacion')).toBeVisible();

  // RF-14: el moderador ve las dos altas con su nombre y decide.
  const sesion = await page.request.post('/api/v1/auth/sesion', { data: { correo: 'moderador@preciojusto.test', contrasena: CONTRASENA_DEMO } });
  const token = ((await sesion.json()) as { acceso: string }).acceso;
  const mod = await (await browser.newContext({ baseURL: page.url().split('/#')[0] })).newPage();
  await mod.goto('/#/cuenta');
  await mod.getByLabel('Correo electrónico').fill('moderador@preciojusto.test');
  await mod.getByLabel('Contraseña', { exact: true }).fill(CONTRASENA_DEMO);
  await mod.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await mod.goto('/#/moderacion');
  await expect(mod.getByText(/por revisar, del más urgente/)).toBeVisible();
  const casoTienda = mod.locator('li.caso').filter({ hasText: `Tienda La Esquina ${sufijo}` });
  const casoProducto = mod.locator('li.caso').filter({ hasText: productoNuevo });
  // La cola está paginada: se recorre hasta encontrar los casos.
  for (let i = 0; i < 20 && (await casoTienda.count()) === 0; i++) await mod.getByRole('button', { name: 'Página siguiente' }).click();
  await casoTienda.getByRole('button', { name: 'Aprobar tienda' }).click();
  await expect(mod.getByText('Caso cerrado sin cambios.')).toBeVisible();
  await mod.goto('/#/moderacion');
  await expect(mod.getByText(/por revisar, del más urgente/)).toBeVisible();
  for (let i = 0; i < 20 && (await casoProducto.count()) === 0; i++) await mod.getByRole('button', { name: 'Página siguiente' }).click();
  await casoProducto.getByRole('button', { name: 'Rechazar' }).click();
  await expect(mod.getByText('Rechazado.')).toBeVisible();
  const busqueda = await page.request.get(`/api/v1/productos?q=${encodeURIComponent(productoNuevo)}`, { headers: { authorization: `Bearer ${token}` } });
  expect(((await busqueda.json()) as { items: Array<{ nombre: string }> }).items.map((p) => p.nombre)).not.toContain(productoNuevo);

  // RF-13: cualquiera puede reportar una tienda desde la comparación.
  await page.goto('/#/comparar');
  await page.getByLabel('¿Qué producto buscas?').fill('arroz');
  await primerProducto(page).click();
  await page.locator('ol[aria-label="Resultados de la comparación"] li').first().getByRole('button', { name: /Más información/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Reportar error/ }).click();
  const reporte = page.getByRole('dialog', { name: 'Reportar un error' });
  await reporte.getByRole('radio', { name: /está repetida/ }).check();
  await reporte.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(page.getByText('Gracias: un moderador lo revisará.')).toBeVisible();
});

test('PS-13 RF-08, RF-18 y RF-19: directorio de tiendas con ficha, historial de un precio y corrección de los datos de la cuenta', async ({ page }) => {
  const auditar = async () => {
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious').map((v) => v.id)).toEqual([]);
  };
  // RF-08: lista accesible y mapa, con filtros y ficha de cada tienda.
  await page.goto('/#/tiendas');
  await expect(page.getByRole('list', { name: 'Lista de tiendas' }).getByRole('listitem').first()).toBeVisible();
  await page.getByLabel('Barrio').selectOption('Centro');
  await expect(page.getByText(/tienda\(s\), en orden alfabético/)).toBeVisible();
  await auditar();
  await page.getByRole('list', { name: 'Lista de tiendas' }).getByRole('button').first().click();
  await expect(page.getByRole('dialog').getByText('Barrio')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();

  // RF-18: historial de un precio desde la comparación.
  await page.goto('/#/comparar');
  await page.getByLabel('¿Qué producto buscas?').fill('arroz');
  await primerProducto(page).click();
  await page.locator(RESULTADOS).getByRole('button', { name: /Más información/ }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Historial del precio/ }).click();
  const historial = page.getByRole('dialog', { name: /Historial en/ });
  await expect(historial.getByRole('table')).toBeVisible();
  await expect(historial.getByText('no se muestra quién los reportó', { exact: false })).toBeVisible();
  await auditar();
  await historial.getByRole('button', { name: 'Cerrar' }).click();

  // RF-19: corregir el seudónimo desde la cuenta.
  await nuevaCuentaEIngresar(page);
  await page.getByRole('button', { name: 'Ver mis datos personales' }).click();
  const nuevo = `corregido_${randomUUID().slice(0, 6)}`;
  await page.getByLabel('Seudónimo').fill(nuevo);
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Tus datos quedaron actualizados.')).toBeVisible();
  await expect(page.getByRole('heading', { name: `Hola, ${nuevo}` })).toBeVisible();
  await auditar();
});
