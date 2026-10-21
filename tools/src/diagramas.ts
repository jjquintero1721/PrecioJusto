/**
 * Renderiza los diagramas Mermaid de docs/diagramas/*.mmd a PNG en docs/diagramas/render/.
 * Usa el navegador Chromium del sistema (Edge o Chrome) o el indicado en PUPPETEER_EXECUTABLE_PATH.
 * Uso: pnpm docs:diagramas [nombre ...]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = path.join(RAIZ, 'docs', 'diagramas');
const SALIDA = path.join(DIR, 'render');

const NAVEGADORES = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter((r): r is string => Boolean(r));

function configuracionPuppeteer(): string {
  const navegador = NAVEGADORES.find((r) => existsSync(r));
  if (!navegador) throw new Error('No se encontró un navegador Chromium; defina PUPPETEER_EXECUTABLE_PATH');
  const ruta = path.join(os.tmpdir(), 'pj-puppeteer.json');
  writeFileSync(ruta, JSON.stringify({ executablePath: navegador, args: ['--no-sandbox'] }));
  return ruta;
}

const configMermaid = path.join(DIR, 'mermaid.config.json');
const puppeteer = configuracionPuppeteer();
const filtro = new Set(process.argv.slice(2));
mkdirSync(SALIDA, { recursive: true });

const fuentes = readdirSync(DIR).filter((n) => n.endsWith('.mmd') && (filtro.size === 0 || filtro.has(path.basename(n, '.mmd'))));
let renderizados = 0;
for (const nombre of fuentes) {
  const entrada = path.join(DIR, nombre);
  const png = path.join(SALIDA, nombre.replace(/\.mmd$/, '.png'));
  if (filtro.size === 0 && existsSync(png) && statSync(png).mtimeMs > statSync(entrada).mtimeMs) continue;
  console.log(`→ ${nombre}`);
  // En Windows mmdc es un .cmd y requiere shell, por lo que las rutas con espacios se citan.
  const enShell = process.platform === 'win32';
  const args = ['-p', puppeteer, '-c', configMermaid, '-i', entrada, '-o', png, '-s', '2', '-b', 'white'];
  execFileSync('mmdc', enShell ? args.map((a) => `"${a}"`) : args, { stdio: 'inherit', shell: enShell });
  renderizados++;
}
console.log(`${renderizados} diagrama(s) renderizado(s), ${fuentes.length - renderizados} sin cambios.`);
