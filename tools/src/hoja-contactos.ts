/**
 * Hoja de contactos de las páginas de un PDF (para revisar el diseño de un documento de un vistazo).
 * Uso: pnpm exec tsx tools/src/hoja-contactos.ts <carpeta-con-png> <salida.png> [columnas]
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const [carpeta, salida, columnas = '5'] = process.argv.slice(2);
if (!carpeta || !salida) throw new Error('Uso: hoja-contactos <carpeta> <salida.png> [columnas]');
const imagenes = readdirSync(carpeta)
  .filter((n) => n.endsWith('.png'))
  .sort()
  .map((n) => `<figure><img src="data:image/png;base64,${readFileSync(path.join(carpeta, n)).toString('base64')}"><figcaption>${n}</figcaption></figure>`);
const html = `<html><body style="margin:0;background:#bbb;font:10px sans-serif"><div style="display:grid;grid-template-columns:repeat(${columnas},1fr);gap:6px;padding:6px">${imagenes.join('')}</div>
<style>figure{margin:0;background:#fff}img{width:100%;display:block}figcaption{padding:2px}</style></body></html>`;
const navegador = await chromium.launch({ channel: 'msedge' });
const pagina = await navegador.newPage({ viewport: { width: 1600, height: 900 } });
await pagina.setContent(html);
await pagina.screenshot({ path: salida, fullPage: true });
await navegador.close();
