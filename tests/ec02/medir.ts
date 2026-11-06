/**
 * PS-09 — EC-02: tiempo desde que un comercio cambia su precio oficial hasta que la comparación deja de
 * mostrar el anterior: instante de la última lectura con el valor anterior (medición automatizada contra el despliegue local, a través del proxy y las réplicas).
 * Ejecución: pnpm exec tsx tests/ec02/medir.ts  (variables: URL_BASE, REPETICIONES, ETIQUETA)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const BASE = process.env['URL_BASE'] ?? 'http://localhost:8080';
const REPETICIONES = Number(process.env['REPETICIONES'] ?? 20);
const ETIQUETA = process.env['ETIQUETA'] ?? 'cache-30s';
const UMBRAL_S = 60;
/** Lecturas seguidas con el valor nuevo para dar el cambio por propagado a todas las réplicas. */
const LECTURAS_ESTABLES = 12;
const PAUSA_MS = 200;
const raiz = path.resolve(import.meta.dirname, '../..');
const contrasena = process.env['SEMILLA_CONTRASENA_DEMO'] ?? /^SEMILLA_CONTRASENA_DEMO=(.*)$/m.exec(readFileSync(path.join(raiz, '.env.example'), 'utf8'))![1]!.trim();

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pedir<T>(ruta: string, opciones: { metodo?: string; cuerpo?: unknown; token?: string } = {}): Promise<T> {
  const r = await fetch(`${BASE}/api/v1${ruta}`, {
    method: opciones.metodo ?? 'GET',
    headers: { 'content-type': 'application/json', ...(opciones.token ? { authorization: `Bearer ${opciones.token}` } : {}) },
    body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
  });
  if (!r.ok) throw new Error(`${opciones.metodo ?? 'GET'} ${ruta}: ${r.status} ${await r.text()}`);
  return (r.status === 204 ? undefined : await r.json()) as T;
}

interface Item {
  establecimiento: { id: string };
  valorCop: number;
  origen: string;
}

async function valorMostrado(presentacionId: string, establecimientoId: string): Promise<number | null> {
  const c = await pedir<{ items: Item[] }>(`/comparaciones?presentacion=${presentacionId}`);
  return c.items.find((i) => i.establecimiento.id === establecimientoId)?.valorCop ?? null;
}

const { acceso } = await pedir<{ acceso: string }>('/auth/sesion', { metodo: 'POST', cuerpo: { correo: 'comercio@preciojusto.test', contrasena } });
const perfiles = await pedir<{ items: Array<{ id: string; estado: string; soloLectura: boolean; establecimiento: { id: string; nombre: string } }> }>('/comercio/perfiles', { token: acceso });
const perfil = perfiles.items.find((p) => p.estado === 'verificado' && !p.soloLectura);
if (!perfil) throw new Error('La cuenta demo de comercio no tiene un establecimiento verificado');
const precios = await pedir<{ items: Array<{ presentacion: { id: string; descripcion: string }; valorCop: number }> }>(`/comercio/perfiles/${perfil.id}/precios`, { token: acceso });
const objetivo = precios.items[0]!;
const base = objetivo.valorCop;

const muestras: Array<{ repeticion: number; anterior: number; nuevo: number; primeraLecturaNuevaS: number; ultimaLecturaAnteriorS: number; lecturas: number }> = [];
let anterior = base;
for (let i = 1; i <= REPETICIONES; i++) {
  const nuevo = base + (i % 2 === 1 ? 100 : 0);
  // Calienta la caché de todas las réplicas con el valor anterior antes del cambio.
  for (let k = 0; k < 6; k++) await valorMostrado(objetivo.presentacion.id, perfil.establecimiento.id);
  const t0 = performance.now();
  await pedir(`/comercio/perfiles/${perfil.id}/precios`, { metodo: 'POST', token: acceso, cuerpo: { presentacionId: objetivo.presentacion.id, valorCop: nuevo } });
  let primera = -1;
  let ultimaAnterior = 0;
  let seguidas = 0;
  let lecturas = 0;
  while (seguidas < LECTURAS_ESTABLES) {
    const v = await valorMostrado(objetivo.presentacion.id, perfil.establecimiento.id);
    const t = (performance.now() - t0) / 1000;
    lecturas++;
    if (v === nuevo) {
      seguidas++;
      if (primera < 0) primera = t;
    } else {
      seguidas = 0;
      ultimaAnterior = t;
    }
    if (t > 180) throw new Error(`Repetición ${i}: el cambio no se propagó en 180 s`);
    await esperar(PAUSA_MS);
  }
  muestras.push({ repeticion: i, anterior, nuevo, primeraLecturaNuevaS: +primera.toFixed(2), ultimaLecturaAnteriorS: +ultimaAnterior.toFixed(2), lecturas });
  console.log(`#${i} ${anterior} → ${nuevo}: primera lectura nueva ${primera.toFixed(2)} s, última lectura del anterior ${ultimaAnterior.toFixed(2)} s`);
  anterior = nuevo;
}
// Deja el precio como estaba.
if (anterior !== base) await pedir(`/comercio/perfiles/${perfil.id}/precios`, { metodo: 'POST', token: acceso, cuerpo: { presentacionId: objetivo.presentacion.id, valorCop: base } });

const tiempos = muestras.map((m) => m.ultimaLecturaAnteriorS).sort((a, b) => a - b);
const percentil = (p: number) => tiempos[Math.min(tiempos.length - 1, Math.ceil((p / 100) * tiempos.length) - 1)]!;
const resumen = {
  prueba: 'PS-09 EC-02 (medición automatizada)',
  fecha: new Date().toISOString(),
  configuracion: ETIQUETA,
  entorno: `${BASE}, proxy Caddy con 2 réplicas de la API (round robin)`,
  presentacion: objetivo.presentacion.descripcion,
  repeticiones: REPETICIONES,
  umbralS: UMBRAL_S,
  medianaS: percentil(50),
  p95S: percentil(95),
  maximoS: tiempos.at(-1),
  cumple: (tiempos.at(-1) ?? Infinity) <= UMBRAL_S,
  muestras,
};
const salida = path.join(raiz, 'docs/evidencias/ec02');
mkdirSync(salida, { recursive: true });
writeFileSync(path.join(salida, `ps09-ec02-${ETIQUETA}.json`), `${JSON.stringify(resumen, null, 2)}\n`);
console.log(`Mediana ${resumen.medianaS} s, p95 ${resumen.p95S} s, máximo ${resumen.maximoS} s (umbral ${UMBRAL_S} s): ${resumen.cumple ? 'cumple' : 'no cumple'}`);
