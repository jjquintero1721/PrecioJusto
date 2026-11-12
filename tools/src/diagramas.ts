/**
 * Renderiza los diagramas Mermaid de docs/diagramas/*.mmd a PNG en docs/diagramas/render/.
 * Usa Mermaid dentro de un navegador controlado por Playwright: Edge o Chrome instalados en el sistema,
 * o el Chromium de Playwright (`pnpm exec playwright install chromium`). Se eligió Playwright en lugar de
 * mermaid-cli porque su versión de Puppeteer dejó de poder lanzar las versiones recientes de Edge.
 * Uso: pnpm docs:diagramas [nombre ...]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from '@playwright/test';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = path.join(RAIZ, 'docs', 'diagramas');
const SALIDA = path.join(DIR, 'render');
const MERMAID = createRequire(import.meta.url).resolve('mermaid/dist/mermaid.min.js');

async function abrirNavegador(): Promise<Browser> {
  for (const channel of ['msedge', 'chrome', undefined]) {
    try {
      return await chromium.launch({ channel });
    } catch {
      /* se prueba el siguiente */
    }
  }
  throw new Error('No se encontró un navegador: instale Edge o Chrome, o ejecute `pnpm exec playwright install chromium`');
}

const configMermaid: unknown = JSON.parse(readFileSync(path.join(DIR, 'mermaid.config.json'), 'utf8'));
const filtro = new Set(process.argv.slice(2));
mkdirSync(SALIDA, { recursive: true });

const fuentes = readdirSync(DIR).filter((n) => n.endsWith('.mmd') && (filtro.size === 0 || filtro.has(path.basename(n, '.mmd'))));
const navegador = await abrirNavegador();
const pagina = await navegador.newPage({ deviceScaleFactor: 2 });
// Los diagramas se publican en escala de grises, como el resto de los documentos.
await pagina.setContent('<!doctype html><html><body style="margin:0;background:#fff"><div id="d" style="filter:grayscale(1)"></div></body></html>');
await pagina.addScriptTag({ path: MERMAID });

let renderizados = 0;
for (const nombre of fuentes) {
  const entrada = path.join(DIR, nombre);
  const png = path.join(SALIDA, nombre.replace(/\.mmd$/, '.png'));
  // Se vuelve a renderizar si cambió la fuente o el propio renderizador.
  const fuenteMasNueva = Math.max(statSync(entrada).mtimeMs, statSync(fileURLToPath(import.meta.url)).mtimeMs);
  if (filtro.size === 0 && existsSync(png) && statSync(png).mtimeMs > fuenteMasNueva) continue;
  console.log(`→ ${nombre}`);
  const codigo = readFileSync(entrada, 'utf8');
  await pagina.evaluate(
    async ([texto, config]) => {
      const m = (window as unknown as { mermaid: { initialize: (c: unknown) => void; render: (id: string, t: string) => Promise<{ svg: string }> } }).mermaid;
      m.initialize({ startOnLoad: false, ...(config as object) });
      const { svg } = await m.render('g', texto);
      document.getElementById('d')!.innerHTML = svg;
    },
    [codigo, configMermaid] as const,
  );
  await pagina.locator('#d svg').screenshot({ path: png });
  renderizados++;
}
await navegador.close();
console.log(`${renderizados} diagrama(s) renderizado(s), ${fuentes.length - renderizados} sin cambios.`);
