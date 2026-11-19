/**
 * PC-05 — EC-17 (EC-07 del anexo 1): 200 consumidores comparan canastas de 20 productos en un fin de semana de quincena.
 * Medida: p95 ≤ 3 s, tasa de error < 1 % y, en el 100 % de las respuestas, disponibles + faltantes = productos de la
 * canasta, total = suma de las líneas y ningún faltante con valor (los productos sin precio no suman como cero).
 * Ejecución: docker run --rm -i -v "$PWD/tests/carga:/carga" grafana/k6 run /carga/ec17-canasta.js
 * Variables: URL_BASE (por defecto http://host.docker.internal:8080), VUS (200), MANTENER (5m), PRODUCTOS (20).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const BASE = __ENV.URL_BASE || 'http://host.docker.internal:8080';
const VUS = Number(__ENV.VUS || 200);
const MANTENER = __ENV.MANTENER || '5m';
const PRODUCTOS = Number(__ENV.PRODUCTOS || 20);

const correccion = new Rate('canasta_correcta');

export const options = {
  scenarios: {
    quincena: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: VUS },
        { duration: MANTENER, target: VUS },
        { duration: '20s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    'http_req_duration{consulta:canasta}': ['p(95)<3000'],
    http_req_failed: ['rate<0.01'],
    canasta_correcta: ['rate==1'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

const TERMINOS = [
  'arroz', 'aceite', 'leche', 'huevo', 'tomate', 'papa', 'panela', 'azucar', 'cafe', 'pollo', 'platano', 'cebolla',
  'frijol', 'lenteja', 'pasta', 'sal', 'atun', 'harina', 'chocolate', 'mantequilla', 'queso', 'carne', 'zanahoria',
  'banano', 'naranja', 'detergente', 'jabon', 'papel', 'gaseosa', 'agua', 'galleta', 'pan', 'yuca', 'limon',
];

export function setup() {
  const productos = new Set();
  for (const t of TERMINOS) {
    const r = http.get(`${BASE}/api/v1/productos?q=${t}&limite=5`);
    for (const p of r.json('items') || []) productos.add(p.id);
  }
  const lista = [...productos];
  if (lista.length < PRODUCTOS) throw new Error(`Solo hay ${lista.length} productos; se necesitan ${PRODUCTOS}`);
  return { productos: lista };
}

/** Canasta aleatoria: 20 productos distintos con cantidades entre 0,5 y 5. */
function canastaAleatoria(productos) {
  const copia = [...productos];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia.slice(0, PRODUCTOS).map((producto) => ({ producto, cantidad: Math.round((0.5 + Math.random() * 4.5) * 2) / 2 }));
}

function esCorrecta(respuesta, items) {
  const resultados = respuesta.resultados || [];
  return resultados.every((r) => {
    const sumaLineas = r.lineas.reduce((s, l) => s + l.subtotalCop, 0);
    const conPrecio = new Set(r.lineas.map((l) => l.productoId));
    return r.disponibles + r.faltantes.length === items.length && r.totalCop === sumaLineas && r.faltantes.every((f) => !conPrecio.has(f));
  });
}

export default function (datos) {
  const items = canastaAleatoria(datos.productos);
  const orden = Math.random() < 0.5 ? 'disponibles' : 'total';
  const r = http.post(`${BASE}/api/v1/canastas/comparacion`, JSON.stringify({ items, orden }), {
    headers: { 'content-type': 'application/json' },
    tags: { consulta: 'canasta' },
  });
  const ok = check(r, { 'estado 200': (x) => x.status === 200 });
  if (ok) correccion.add(esCorrecta(r.json(), items));
  sleep(1 + Math.random() * 2);
}
