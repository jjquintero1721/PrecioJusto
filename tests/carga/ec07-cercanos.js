/**
 * PC-02 — EC-07: 200 consumidores consultan «cercanos con mejor precio» con radio de 2 km en hora pico.
 * Medida: p95 ≤ 2 s y tasa de error < 1 %.
 * Ejecución: docker run --rm -i -v "$PWD/tests/carga:/carga" grafana/k6 run /carga/ec07-cercanos.js
 * Variables: URL_BASE (por defecto http://host.docker.internal:8080), VUS (200), MANTENER (5m).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.URL_BASE || 'http://host.docker.internal:8080';
const VUS = Number(__ENV.VUS || 200);
const MANTENER = __ENV.MANTENER || '5m';

export const options = {
  scenarios: {
    pico: {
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
    'http_req_duration{consulta:cercanos}': ['p(95)<2000'],
    http_req_failed: ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

// Puntos de la ciudad con decimales distintos para que la caché no resuelva todas las consultas.
const CENTRO = [4.5339, -75.6811];
const TERMINOS = ['arroz', 'aceite', 'leche', 'huevo', 'tomate', 'papa', 'panela', 'azucar', 'cafe', 'pollo', 'platano', 'cebolla'];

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
  const lat = (CENTRO[0] + (Math.random() - 0.5) * 0.06).toFixed(3);
  const lon = (CENTRO[1] + (Math.random() - 0.5) * 0.06).toFixed(3);
  const r = http.get(`${BASE}/api/v1/comparaciones/cercanos?producto=${producto}&lat=${lat}&lon=${lon}&radio=2000&orden=distancia`, { tags: { consulta: 'cercanos' } });
  check(r, {
    'estado 200': (x) => x.status === 200,
    'ordenado por distancia': (x) => {
      if (x.status !== 200) return false;
      const d = (x.json('items') || []).map((i) => i.distanciaM);
      return d.every((v, i) => i === 0 || v >= d[i - 1]);
    },
  });
  sleep(1 + Math.random() * 2);
}
