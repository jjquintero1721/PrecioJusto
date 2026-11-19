/**
 * Prueba de humo (ADR-0035): verifica que una versión recién desplegada atiende los flujos principales.
 * Se ejecuta en la máquina contra staging y, al promover, contra producción.
 * Uso: docker run --rm -i --network host -e URL_BASE=http://127.0.0.1:8081 grafana/k6:2.3.0 run - < tests/humo/humo.js
 */
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.URL_BASE || 'http://127.0.0.1:8081';

export const options = {
  vus: 5,
  duration: __ENV.DURACION || '30s',
  thresholds: {
    checks: ['rate==1'],
    http_req_failed: ['rate==0'],
    http_req_duration: ['p(95)<2000'],
  },
};

export function setup() {
  const r = http.get(`${BASE}/api/v1/productos?q=arroz&limite=5`);
  const productos = (r.json('items') || []).map((p) => p.id);
  const otros = (http.get(`${BASE}/api/v1/productos?q=aceite&limite=5`).json('items') || []).map((p) => p.id);
  return { producto: productos[0], canasta: [...new Set([...productos, ...otros])].slice(0, 5) };
}

export default function (datos) {
  check(http.get(`${BASE}/`), { 'la PWA responde': (r) => r.status === 200 && r.body.includes('PrecioJusto') });
  check(http.get(`${BASE}/api/v1/salud`), { 'la API está en servicio': (r) => r.status === 200 && r.json('estado') === 'en_servicio' });
  check(http.get(`${BASE}/api/v1/comparaciones?producto=${datos.producto}`), {
    'la comparación declara su criterio': (r) => r.status === 200 && typeof r.json('criterio.descripcion') === 'string',
  });
  const canasta = http.post(
    `${BASE}/api/v1/canastas/comparacion`,
    JSON.stringify({ items: datos.canasta.map((producto) => ({ producto, cantidad: 1 })) }),
    { headers: { 'content-type': 'application/json' } },
  );
  check(canasta, { 'la canasta responde con resultados': (r) => r.status === 200 && Array.isArray(r.json('resultados')) });
  sleep(1);
}
