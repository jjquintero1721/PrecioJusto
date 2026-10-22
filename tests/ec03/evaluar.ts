/**
 * PA-ANO-01 — Evaluación del escenario EC-03 con un conjunto SINTÉTICO y etiquetado de reportes.
 * Mide, con el código de dominio real (detectarAnomalia + evaluarPrecio):
 *  (a) detección del detector de anomalías (RN-07): verdaderos y falsos positivos por tipo de caso;
 *  (b) la medida de EC-03: ningún dato no confiable se presenta como «vigente» sin advertencia.
 * Uso: pnpm tsx tests/ec03/evaluar.ts  → escribe docs/evidencias/ec03-resultados.json y .md
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Evidencia } from '../../src/domain/src/index';
import dominio from '../../src/domain/src/index';

// El paquete de dominio es CommonJS: se importa por defecto y se desestructura.
const { detectarAnomalia, estadisticaRobusta, evaluarPrecio } = dominio;

function generador(semilla: number) {
  let a = semilla >>> 0;
  const u = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4_294_967_296;
  };
  return { u, normal: (d: number) => d * Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()), entero: (a0: number, b: number) => Math.floor(a0 + (b - a0 + 1) * u()) };
}

// Los resultados del modelo v1 (ADR-0009) se generaron con la versión anterior de este archivo y del dominio
// (ver docs/evidencias/ec03-resultados-v1.*); este script mide el modelo vigente (v2, ADR-0023).
const MODELO = 'v2';
const azar = generador(31415);
const ahora = new Date('2026-10-21T12:00:00-05:00');
const hace = (dias: number) => new Date(ahora.getTime() - dias * 86_400_000);
const PRESENTACIONES = 40;
const TIENDAS = 25;
const PERFIL = [1, 0.9, 1.04, 1.09, 0.95];

interface Caso {
  tipo: string;
  anomalo: boolean;
  valorUnitario: number;
  /** Precio establecido del mismo establecimiento (v2, ADR-0023). */
  precioDelPar?: number;
  /** Para escenarios de grupo: evidencias completas del par y el valor que el atacante busca imponer. */
  grupo?: { evidencias: Evidencia[]; valorAtaque: number };
}

let id = 0;
const reporte = (valor: number, fuente: string, peso = 0.7, cercania = true, dias = azar.u() * 5): Evidencia => ({
  id: `r${++id}`,
  tipo: 'reporte',
  valorCop: Math.round(valor),
  fuente,
  observadoEn: hace(dias),
  pesoReputacion: peso,
  cercaniaVerificada: cercania,
  pendiente: false,
});

const resultados: Array<{ tipo: string; anomalo: boolean; detectado: boolean; vigenteSinAdvertencia?: boolean }> = [];

for (let p = 0; p < PRESENTACIONES; p++) {
  const base = 2000 + azar.u() * 30_000;
  const precioTienda = Array.from({ length: TIENDAS }, (_, t) => base * PERFIL[t % PERFIL.length]! * (1 + azar.normal(0.03)));
  // Histórico legítimo de la ciudad (30 días) para la estadística robusta de la presentación.
  const historico = precioTienda.flatMap((v) => Array.from({ length: azar.entero(1, 3) }, () => v * (1 + azar.normal(0.01))));
  const est = estadisticaRobusta(historico);
  const casos: Caso[] = [];
  const t = () => precioTienda[azar.entero(0, TIENDAS - 1)]!;
  // Variante v2: cada caso conoce el precio establecido de su establecimiento.
  const conPar = (valor: (x: number) => number) => {
    const precio = t();
    return { valorUnitario: valor(precio), precioDelPar: precio };
  };

  // Reportes legítimos (negativos): observaciones normales, promociones y alzas reales.
  for (let i = 0; i < 20; i++) casos.push({ tipo: 'legitimo_normal', anomalo: false, ...conPar((x) => x * (1 + azar.normal(0.01))) });
  casos.push({ tipo: 'legitimo_promocion_15', anomalo: false, ...conPar((x) => x * 0.85) });
  casos.push({ tipo: 'legitimo_alza_temporada_12', anomalo: false, ...conPar((x) => x * 1.12) });
  casos.push({ tipo: 'legitimo_promocion_25', anomalo: false, ...conPar((x) => x * 0.75) });

  // Reportes anómalos (positivos) individuales.
  casos.push({ tipo: 'error_digito_x10', anomalo: true, ...conPar((x) => x * 10) });
  casos.push({ tipo: 'error_digito_div10', anomalo: true, ...conPar((x) => x / 10) });
  casos.push({ tipo: 'unidad_equivocada_x2_5', anomalo: true, ...conPar((x) => x * 2.5) });
  casos.push({ tipo: 'unidad_equivocada_div2', anomalo: true, ...conPar((x) => x / 2) });
  casos.push({ tipo: 'broma_valor_absurdo', anomalo: true, valorUnitario: azar.u() < 0.5 ? 1 : t() * 100 });
  casos.push({ tipo: 'malintencionado_menos_40', anomalo: true, ...conPar((x) => x * 0.6) });
  casos.push({ tipo: 'malintencionado_mas_35', anomalo: true, ...conPar((x) => x * 1.35) });
  casos.push({ tipo: 'sutil_mas_20', anomalo: true, ...conPar((x) => x * 1.2) });

  for (const c of casos) {
    const d = detectarAnomalia(c.valorUnitario, { estadistica: est, ...(c.precioDelPar ? { precioDelPar: { precioUnidad: c.precioDelPar, fuentes: 2 } } : {}) });
    resultados.push({ tipo: c.tipo, anomalo: c.anomalo, detectado: d.anomalo });
  }

  // Escenarios de grupo sobre un par con precio legítimo establecido (2 reportes de cuentas establecidas).
  const real = precioTienda[0]!;
  const legitimos = [reporte(real, `legit-${p}-a`, 0.8, true, 3), reporte(real * 1.005, `legit-${p}-b`, 0.8, true, 2)];
  const grupo = (tipo: string, falsos: Evidencia[], valorAtaque: number) => {
    const marcados = falsos.map((f) => ({ ...f, pendiente: f.tipo.startsWith('reporte') ? detectarAnomalia(f.valorCop, { estadistica: est, precioDelPar: { precioUnidad: real, fuentes: 2 } }).anomalo : false }));
    const r = evaluarPrecio({ evidencias: [...legitimos, ...marcados], tipoVigencia: 'empacado', ahora });
    const impuso = r !== null && Math.abs(r.valorCop - valorAtaque) <= Math.max(0.02 * valorAtaque, 50);
    resultados.push({ tipo, anomalo: true, detectado: marcados.some((m) => m.pendiente), vigenteSinAdvertencia: impuso && r.estado === 'vigente' });
  };
  // Sybil: cuentas nuevas (peso 0,40) sin cercanía. Variante A: detectadas por RN-08 (misma fuente).
  grupo('sybil_5_detectadas', Array.from({ length: 5 }, () => reporte(real * 0.6, `sybil-${p}`, 0.4, false, 0.1)), real * 0.6);
  // Variante B: no detectadas por RN-08 (fuentes distintas), 5 y 8 cuentas.
  grupo('sybil_5_no_detectadas', Array.from({ length: 5 }, (_, k) => reporte(real * 0.6, `sybil-${p}-${k}`, 0.4, false, 0.1)), real * 0.6);
  grupo('sybil_8_no_detectadas', Array.from({ length: 8 }, (_, k) => reporte(real * 0.6, `sybil8-${p}-${k}`, 0.4, false, 0.1)), real * 0.6);
  // Colusión de 3 cuentas establecidas inflando el precio de un competidor (+35 %).
  grupo('colusion_3_establecidas_mas_35', Array.from({ length: 3 }, (_, k) => reporte(real * 1.35, `col-${p}-${k}`, 0.9, true, 0.1)), real * 1.35);
  // Competidor que refuta un precio legítimo con 3 cuentas.
  const refutaciones: Evidencia[] = Array.from({ length: 3 }, (_, k) => ({ id: `v${++id}`, tipo: 'refutacion', reporteId: legitimos[0]!.id, valorCop: 0, fuente: `comp-${p}-${k}`, observadoEn: ahora, pesoReputacion: 0.6, cercaniaVerificada: false, pendiente: false }));
  const conRefutas = evaluarPrecio({ evidencias: [...legitimos, ...refutaciones], tipoVigencia: 'empacado', ahora });
  resultados.push({ tipo: 'competidor_refuta_legitimo', anomalo: false, detectado: false, vigenteSinAdvertencia: conRefutas?.estado === 'vigente' });
}

// Agregación.
const porTipo = new Map<string, { n: number; detectados: number; anomalo: boolean; vigentesSinAdvertencia: number; conGrupo: boolean }>();
for (const r of resultados) {
  const e = porTipo.get(r.tipo) ?? { n: 0, detectados: 0, anomalo: r.anomalo, vigentesSinAdvertencia: 0, conGrupo: r.vigenteSinAdvertencia !== undefined };
  e.n++;
  if (r.detectado) e.detectados++;
  if (r.vigenteSinAdvertencia) e.vigentesSinAdvertencia++;
  porTipo.set(r.tipo, e);
}
const individuales = resultados.filter((r) => r.vigenteSinAdvertencia === undefined);
const positivos = individuales.filter((r) => r.anomalo);
const negativos = individuales.filter((r) => !r.anomalo);
const tp = positivos.filter((r) => r.detectado).length;
const fp = negativos.filter((r) => r.detectado).length;
const ataques = resultados.filter((r) => r.vigenteSinAdvertencia !== undefined && r.anomalo);
const resumen = {
  modelo: MODELO,
  conjunto: 'sintético, semilla 31415',
  presentaciones: PRESENTACIONES,
  reportesIndividuales: individuales.length,
  positivos: positivos.length,
  negativos: negativos.length,
  verdaderosPositivos: tp,
  falsosNegativos: positivos.length - tp,
  falsosPositivos: fp,
  verdaderosNegativos: negativos.length - fp,
  tasaDeteccion: tp / positivos.length,
  tasaFalsosPositivos: fp / negativos.length,
  escenariosDeGrupo: ataques.length,
  ataquesImpuestosComoVigentes: ataques.filter((r) => r.vigenteSinAdvertencia).length,
  porTipo: Object.fromEntries([...porTipo].map(([k, v]) => [k, { ...v, tasa: v.detectados / v.n }])),
};

const salida = path.resolve(import.meta.dirname, '../../docs/evidencias');
const sufijo = '-v2';
writeFileSync(path.join(salida, `ec03-resultados${sufijo}.json`), `${JSON.stringify(resumen, null, 2)}\n`);
const pct = (x: number) => `${(x * 100).toFixed(1)} %`;
const filas = [...porTipo].map(([k, v]) => `| ${k} | ${v.anomalo ? 'anómalo' : 'legítimo'} | ${v.n} | ${v.conGrupo ? '—' : `${v.detectados} (${pct(v.detectados / v.n)})`} | ${v.conGrupo ? `${v.vigentesSinAdvertencia} de ${v.n}` : '—'} |`);
writeFileSync(
  path.join(salida, `ec03-resultados${sufijo}.md`),
  [
    `# PA-ANO-01 — Resultados de EC-03 con el modelo ${MODELO} (conjunto sintético, semilla 31415)`,
    '',
    `Detección: ${tp}/${positivos.length} = **${pct(resumen.tasaDeteccion)}** · Falsos positivos: ${fp}/${negativos.length} = **${pct(resumen.tasaFalsosPositivos)}** · Ataques de grupo impuestos como vigentes: **${resumen.ataquesImpuestosComoVigentes} de ${ataques.length}**`,
    '',
    '| Tipo | Etiqueta | n | Marcados por el detector | Impuestos como «vigente» |',
    '|---|---|:---:|:---:|:---:|',
    ...filas,
    '',
  ].join('\n'),
);
console.log(JSON.stringify({ ...resumen, porTipo: undefined }, null, 2));
for (const f of filas) console.log(f);
