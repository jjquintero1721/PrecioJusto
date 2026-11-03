/**
 * Inventario de dependencias de producción y sus licencias (corte 3).
 * Uso: pnpm exec tsx tools/src/licencias.ts  → docs/evidencias/licencias.json y licencias.md
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

interface Paquete {
  name: string;
  versions: string[];
  license: string;
  homepage?: string;
}

const raiz = path.resolve(import.meta.dirname, '../..');
const salida = execFileSync('pnpm', ['licenses', 'list', '--json', '--prod', '-r'], { cwd: raiz, encoding: 'utf8', shell: true, maxBuffer: 32 * 1024 * 1024 });
const porLicencia = JSON.parse(salida) as Record<string, Paquete[]>;

/** Licencias que exigen revisión: no son permisivas o imponen condiciones de uso. */
const OBSERVACIONES: Record<string, string> = {
  'Hippocratic-2.1':
    'No es una licencia de código abierto aprobada por la OSI: prohíbe usos que violen derechos humanos. Compatible con el uso académico y con la finalidad del proyecto; revisar antes de un uso comercial.',
  '(MIT OR GPL-3.0-or-later)': 'Licencia dual; el proyecto la usa bajo MIT.',
  'OFL-1.1': 'Fuentes tipográficas; permite incrustarlas y distribuirlas con el software, sin venderlas por separado.',
};

const filas = Object.entries(porLicencia)
  .flatMap(([licencia, paquetes]) => paquetes.map((p) => ({ nombre: p.name, versiones: p.versions.join(', '), licencia, sitio: p.homepage ?? '' })))
  .sort((a, b) => a.nombre.localeCompare(b.nombre));

const resumen = Object.entries(porLicencia)
  .map(([licencia, paquetes]) => ({ licencia, paquetes: paquetes.length, observacion: OBSERVACIONES[licencia] ?? '' }))
  .sort((a, b) => b.paquetes - a.paquetes);

writeFileSync(path.join(raiz, 'docs/evidencias/licencias.json'), `${JSON.stringify({ generado: new Date().toISOString(), resumen, paquetes: filas }, null, 2)}\n`);

const md = [
  '# Inventario de dependencias y licencias',
  '',
  `Generado con \`pnpm licenses list --prod\` el ${new Date().toISOString().slice(0, 10)}. Incluye las dependencias de producción de todos los paquetes del monorepo (directas y transitivas).`,
  '',
  '## Resumen por licencia',
  '',
  '| Licencia | Paquetes | Observación |',
  '|---|---:|---|',
  ...resumen.map((r) => `| ${r.licencia} | ${r.paquetes} | ${r.observacion} |`),
  '',
  '## Componentes que no son paquetes npm',
  '',
  '| Componente | Uso | Licencia | Observación |',
  '|---|---|---|---|',
  '| PostgreSQL 16 | Base de datos | PostgreSQL License (permisiva) | Imagen oficial `postgis/postgis` |',
  '| PostGIS 3.4 | Funciones geoespaciales | GPL-2.0-or-later | Se ejecuta como servidor aparte; el código del proyecto no se enlaza con él |',
  '| Caddy 2 | Proxy inverso | Apache-2.0 | Imagen oficial |',
  '| Node.js | Entorno de ejecución | MIT | Imagen oficial |',
  '| k6 | Pruebas de carga | AGPL-3.0 | Solo herramienta de pruebas; no se distribuye con el sistema |',
  '| Teselas de OpenStreetMap | Mapa | Datos ODbL; teselas bajo su política de uso | Se muestra la atribución «© colaboradores de OpenStreetMap» |',
  '| SIPSA (DANE) | Precios mayoristas de referencia | Datos abiertos del DANE | Se cita la fuente en la interfaz |',
  '',
  '## Paquetes',
  '',
  '| Paquete | Versión | Licencia |',
  '|---|---|---|',
  ...filas.map((f) => `| ${f.nombre} | ${f.versiones} | ${f.licencia} |`),
  '',
].join('\n');
writeFileSync(path.join(raiz, 'docs/evidencias/licencias.md'), md);
console.log(`${filas.length} paquetes en ${resumen.length} licencias`);
