/**
 * Genera los íconos PNG de la PWA a partir de `src/web/public/icono.svg`: 192 y 512 px (propósito «any»),
 * 512 px «maskable» (con margen de seguridad y fondo completo) y 180 px para iPhone (apple-touch-icon).
 * Uso: pnpm exec tsx tools/src/iconos-pwa.ts
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const publico = path.resolve(import.meta.dirname, '../../src/web/public');
const svg = readFileSync(path.join(publico, 'icono.svg'), 'utf8');
// Versión sin esquinas redondeadas, para que el sistema aplique su propia máscara.
const svgCuadrado = svg.replace('rx="11"', 'rx="0"');

const salidas: Array<{ archivo: string; tamano: number; contenido: string; margen: number }> = [
  { archivo: 'icono-192.png', tamano: 192, contenido: svg, margen: 0 },
  { archivo: 'icono-512.png', tamano: 512, contenido: svg, margen: 0 },
  // Zona segura de los íconos maskable: el 80 % central.
  { archivo: 'icono-maskable-512.png', tamano: 512, contenido: svgCuadrado, margen: 0.1 },
  { archivo: 'apple-touch-icon.png', tamano: 180, contenido: svgCuadrado, margen: 0 },
];

const navegador = await chromium.launch({ channel: 'msedge' });
for (const s of salidas) {
  const pagina = await navegador.newPage({ viewport: { width: s.tamano, height: s.tamano } });
  const borde = Math.round(s.tamano * s.margen);
  await pagina.setContent(
    `<html><body style="margin:0;background:#12372A"><div style="padding:${borde}px;width:${s.tamano - 2 * borde}px;height:${s.tamano - 2 * borde}px">${s.contenido.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`,
  );
  await pagina.screenshot({ path: path.join(publico, s.archivo), omitBackground: s.margen === 0 && s.contenido === svg });
  await pagina.close();
}
await navegador.close();
console.log(`Íconos generados en ${publico}`);
