/**
 * PC-01 — EC-04: 500 usuarios concurrentes consultan comparaciones de precios (fin de semana de quincena).
 * Medida: p95 de la consulta ≤ 2 s y tasa de error < 1 %.
 * Ejecución: docker run --rm -i -v "$PWD/tests/carga:/carga" grafana/k6 run /carga/ec04-comparacion.js
 * Variables: URL_BASE (por defecto http://host.docker.internal:8080), VUS (500), MANTENER (10m).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';

const BASE = __ENV.URL_BASE || 'http://host.docker.internal:8080';
const VUS = Number(__ENV.VUS || 500);
const MANTENER = __ENV.MANTENER || '10m';
const tiempoComparacion = new Trend('tiempo_comparacion', true);

export const options = {
  scenarios: {
    quincena: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: VUS },
        { duration: MANTENER, target: VUS },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    'http_req_duration{consulta:comparacion}': ['p(95)<2000'],
    http_req_failed: ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

const BARRIOS = [
  [4.5339, -75.6811], [4.5402, -75.6735], [4.5479, -75.6688], [4.5283, -75.6906], [4.5235, -75.6742], [4.5455, -75.6603],
  [4.5096, -75.6875], [4.5049, -75.6969], [4.517, -75.666], [4.5205, -75.6987], [4.5381, -75.6933], [4.513, -75.679],
];
const CRITERIOS = ['precio_unidad', 'precio_unidad', 'precio_unidad', 'distancia', 'precio_desplazamiento'];
const TERMINOS = ['arroz', 'aceite', 'leche', 'huevo', 'tomate', 'papa', 'panela', 'azucar', 'cafe', 'pollo', 'platano', 'cebolla', 'lenteja', 'frijol', 'pasta', 'detergente'];

export function setup() {
  const productos = [];
  for (const t of TERMINOS) {
    const r = http.get(`${BASE}/api/v1/productos?q=${t}&limite=3`);
    for (const p of r.json('items') || []) productos.push(p.id);
  }
  return { productos };
}

export default function (datos) {
  const producto = datos.productos[Math.floor(Math.random() * datos.productos.length)];
  const criterio = CRITERIOS[Math.floor(Math.random() * CRITERIOS.length)];
  let url = `${BASE}/api/v1/comparaciones?producto=${producto}&orden=${criterio}`;
  // El 70 % consulta cerca de un barrio (ubicación redondeada), el resto en toda la ciudad.
  if (Math.random() < 0.7 || criterio !== 'precio_unidad') {
    const [lat, lon] = BARRIOS[Math.floor(Math.random() * BARRIOS.length)];
    url += `&lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}&radio=${[1000, 2000, 3000, 5000][Math.floor(Math.random() * 4)]}&tarifaKm=500`;
  }
  const r = http.get(url, { tags: { consulta: 'comparacion' } });
  tiempoComparacion.add(r.timings.duration);
  check(r, { 'estado 200': (x) => x.status === 200, 'declara el criterio': (x) => x.status === 200 && x.json('criterio.codigo') === criterio });
  sleep(1 + Math.random() * 2); // tiempo de lectura del usuario
}
