/**
 * PC-03 — EC-12: cuentas que envían ráfagas de reportes mientras 100 consumidores comparan precios.
 * Medidas: el 100 % de los reportes por encima del límite de aportes (RN-09: 20 cada 10 min) se rechaza
 * con HTTP 429, y el p95 de la consulta durante la ráfaga no empeora más de un 10 % frente al tramo sin ráfaga.
 * Ejecución: docker run --rm -i -v "$PWD/tests/carga:/carga" grafana/k6 run /carga/ec12-rafagas.js
 * Requiere VERIFICACION_AUTOMATICA=true (valor de compose.yaml) para crear las cuentas de la prueba.
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { Counter } from 'k6/metrics';

const BASE = __ENV.URL_BASE || 'http://host.docker.internal:8080';
const CUENTAS = Number(__ENV.CUENTAS || 5);
const INTENTOS = Number(__ENV.INTENTOS || 60);
const LIMITE = 20;

/** UUID v4 para la cabecera Idempotency-Key que exige el registro de precios (ADR-0014). */
const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => ((c === 'x' ? Math.random() * 16 : (Math.random() * 4) | 8) | 0).toString(16));

const aceptados = new Counter('reportes_aceptados');
const rechazados429 = new Counter('reportes_rechazados_429');
const otros = new Counter('reportes_otro_estado');

export const options = {
  scenarios: {
    sin_rafaga: { executor: 'constant-vus', vus: 100, duration: '90s', exec: 'consultar', tags: { fase: 'sin_rafaga' } },
    con_rafaga: { executor: 'constant-vus', vus: 100, duration: '90s', startTime: '90s', exec: 'consultar', tags: { fase: 'con_rafaga' } },
    rafaga: { executor: 'per-vu-iterations', vus: CUENTAS, iterations: 1, startTime: '100s', maxDuration: '70s', exec: 'atacar' },
  },
  thresholds: {
    'http_req_duration{fase:sin_rafaga,consulta:comparacion}': ['p(95)<2000'],
    'http_req_duration{fase:con_rafaga,consulta:comparacion}': ['p(95)<2000'],
    reportes_otro_estado: ['count==0'],
    // MP-08: p95 del registro de un precio en el servidor ≤ 1 s (incluye las respuestas 429).
    'http_req_duration{consulta:reporte}': ['p(95)<1000'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export function setup() {
  const productos = [];
  const presentaciones = [];
  for (const t of ['arroz', 'aceite', 'leche', 'panela', 'azucar', 'cafe', 'pasta', 'lenteja']) {
    for (const p of http.get(`${BASE}/api/v1/productos?q=${t}&limite=3`).json('items') || []) {
      productos.push(p.id);
      for (const pr of p.presentaciones) presentaciones.push(pr.id);
    }
  }
  const establecimientos = (http.get(`${BASE}/api/v1/establecimientos?limite=200`).json('items') || []).map((e) => e.id);
  const tokens = [];
  for (let i = 0; i < CUENTAS; i++) {
    const correo = `rafaga-${Date.now()}-${i}@preciojusto.test`;
    const datos = { correo, contrasena: 'prueba-de-carga-2026', seudonimo: `rafaga_${Date.now() % 100000}_${i}`, autorizaciones: { tratamientoDatos: true, versionPolitica: '1.0' } };
    const registro = http.post(`${BASE}/api/v1/auth/registro`, JSON.stringify(datos), { headers: { 'content-type': 'application/json' } });
    const s = http.post(`${BASE}/api/v1/auth/sesion`, JSON.stringify({ correo, contrasena: datos.contrasena }), { headers: { 'content-type': 'application/json' } });
    if (s.status !== 200 && s.status !== 201) throw new Error(`No se pudo preparar la cuenta ${i}: registro ${registro.status} ${registro.body}; sesión ${s.status} ${s.body}`);
    tokens.push(s.json('acceso'));
  }
  return { productos, presentaciones, establecimientos, tokens };
}

export function consultar(datos) {
  const producto = datos.productos[Math.floor(Math.random() * datos.productos.length)];
  const r = http.get(`${BASE}/api/v1/comparaciones?producto=${producto}&orden=precio_unidad&lat=4.534&lon=-75.681&radio=3000`, { tags: { consulta: 'comparacion' } });
  check(r, { 'consulta 200': (x) => x.status === 200 });
  sleep(1 + Math.random());
}

/** Cada cuenta envía INTENTOS reportes seguidos, cada uno sobre un par distinto (solo cuenta el límite por ventana). */
export function atacar(datos) {
  // __VU es global entre escenarios; cada atacante hace una sola iteración, numerada desde 0 en su escenario.
  const cuenta = exec.scenario.iterationInTest;
  const token = datos.tokens[cuenta];
  for (let i = 0; i < INTENTOS; i++) {
    const cuerpo = {
      presentacionId: datos.presentaciones[(i * 7 + cuenta) % datos.presentaciones.length],
      establecimientoId: datos.establecimientos[(i * 3 + cuenta * 11) % datos.establecimientos.length],
      valorCop: 3000 + i,
      observadoEn: new Date().toISOString(),
    };
    const r = http.post(`${BASE}/api/v1/reportes`, JSON.stringify(cuerpo), {
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'idempotency-key': uuid() },
      tags: { consulta: 'reporte' },
      responseCallback: http.expectedStatuses(201, 429),
    });
    if (r.status === 201) aceptados.add(1);
    else if (r.status === 429) rechazados429.add(1);
    else {
      otros.add(1);
      if (i === 0) console.error(`Estado inesperado ${r.status}: ${r.body}`);
    }
  }
}

export function handleSummary(datos) {
  const ok = datos.metrics.reportes_aceptados?.values.count ?? 0;
  const no = datos.metrics.reportes_rechazados_429?.values.count ?? 0;
  const base = datos.metrics['http_req_duration{fase:sin_rafaga,consulta:comparacion}']?.values['p(95)'];
  const rafaga = datos.metrics['http_req_duration{fase:con_rafaga,consulta:comparacion}']?.values['p(95)'];
  const excesos = CUENTAS * INTENTOS - CUENTAS * LIMITE;
  const resumen = {
    prueba: 'PC-03 EC-12 (medición automatizada)',
    cuentas: CUENTAS,
    intentosPorCuenta: INTENTOS,
    aceptados: ok,
    rechazados429: no,
    excesosEsperados: excesos,
    porcentajeExcesosRechazados: excesos > 0 ? +((100 * no) / excesos).toFixed(1) : null,
    p95ConsultaSinRafagaMs: base && +base.toFixed(1),
    p95ConsultaConRafagaMs: rafaga && +rafaga.toFixed(1),
    p95RegistroMs: +(datos.metrics['http_req_duration{consulta:reporte}']?.values['p(95)'] ?? 0).toFixed(1),
    degradacionP95Pct: base && rafaga ? +((100 * (rafaga - base)) / base).toFixed(1) : null,
  };
  return { stdout: `\n${JSON.stringify(resumen, null, 2)}\n`, '/carga/resultados/pc03-ec12-resumen.json': JSON.stringify({ resumen, metricas: datos.metrics }, null, 2) };
}
