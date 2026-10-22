import { describe, expect, it } from 'vitest';
import { coinciden, evaluarPrecio, pesoReputacion, type Evidencia } from './confianza';

const ahora = new Date('2026-10-21T12:00:00-05:00');

function evaluar(entrada: Parameters<typeof evaluarPrecio>[0]) {
  const r = evaluarPrecio(entrada);
  if (!r) throw new Error('se esperaba un precio');
  return r;
}
const hace = (dias: number) => new Date(ahora.getTime() - dias * 86_400_000);

let secuencia = 0;
function reporte(parcial: Partial<Evidencia> & { valorCop: number; fuente: string }): Evidencia {
  secuencia += 1;
  return {
    id: `r${secuencia}`,
    tipo: 'reporte',
    observadoEn: ahora,
    pesoReputacion: 0.6,
    cercaniaVerificada: true,
    pendiente: false,
    ...parcial,
  };
}
function voto(reporteId: string, fuente: string, tipo: 'confirmacion' | 'refutacion', dias = 0): Evidencia {
  secuencia += 1;
  return {
    id: `v${secuencia}`,
    tipo,
    reporteId,
    valorCop: 0,
    fuente,
    observadoEn: hace(dias),
    pesoReputacion: 0.6,
    cercaniaVerificada: true,
    pendiente: false,
  };
}

describe('RN-04 Coincidencia de valores', () => {
  it('PU-CNF-01 coinciden si difieren ≤ 2 % o ≤ 50 COP', () => {
    expect(coinciden(4100, 4180)).toBe(true);
    expect(coinciden(4100, 4200)).toBe(false);
    expect(coinciden(1000, 1049)).toBe(true);
    expect(coinciden(1000, 1051)).toBe(false);
  });
});

describe('Reputación acotada (ADR-0009)', () => {
  it('PU-CNF-02 cuentas de menos de 72 h pesan 0,40; el peso crece con aportes aceptados y se acota a [0,40; 1]', () => {
    expect(pesoReputacion({ aceptados: 50, rechazados: 0, creadaEn: hace(1) }, ahora)).toBe(0.4);
    expect(pesoReputacion({ aceptados: 0, rechazados: 0, creadaEn: hace(10) }, ahora)).toBeCloseTo(0.6, 10);
    expect(pesoReputacion({ aceptados: 10, rechazados: 0, creadaEn: hace(10) }, ahora)).toBeCloseTo(0.8, 10);
    expect(pesoReputacion({ aceptados: 40, rechazados: 0, creadaEn: hace(10) }, ahora)).toBeCloseTo(1, 10);
    expect(pesoReputacion({ aceptados: 20, rechazados: 20, creadaEn: hace(10) }, ahora)).toBeCloseTo(0.8, 10);
  });
});

describe('RN-05 / RN-06 Confianza y estado del precio', () => {
  it('PU-CNF-03 un reporte de una cuenta nueva sin cercanía no queda vigente (C = 0,16)', () => {
    const r = evaluar({
      evidencias: [reporte({ valorCop: 4100, fuente: 'a', pesoReputacion: 0.4, cercaniaVerificada: false })],
      tipoVigencia: 'empacado',
      ahora,
    });
    expect(r.confianza).toBeCloseTo(0.16, 10);
    expect(r.estado).toBe('no_vigente');
  });

  it('PU-CNF-04 un reporte de una cuenta establecida queda con advertencia (C = 0,30)', () => {
    const r = evaluar({ evidencias: [reporte({ valorCop: 4100, fuente: 'a' })], tipoVigencia: 'empacado', ahora });
    expect(r.confianza).toBeCloseTo(0.3, 10);
    expect(r.estado).toBe('advertencia');
  });

  it('PU-CNF-05 dos reportes independientes coincidentes y una confirmación dejan el precio vigente', () => {
    const r1 = reporte({ valorCop: 4100, fuente: 'a' });
    const r2 = reporte({ valorCop: 4150, fuente: 'b' });
    const r = evaluar({ evidencias: [r1, r2, voto(r1.id, 'c', 'confirmacion')], tipoVigencia: 'empacado', ahora });
    expect(r.confianza).toBeCloseTo(1 - 0.7 * 0.7 * 0.79, 10);
    expect(r.estado).toBe('vigente');
    expect(r.fuentes).toBe(3);
    expect(r.confirmaciones).toBe(1);
    expect(r.valorCop).toBe(4125);
  });

  it('PU-CNF-06 varios reportes de la misma fuente cuentan como uno (RN-08)', () => {
    const r = evaluar({
      evidencias: [reporte({ valorCop: 4100, fuente: 'a' }), reporte({ valorCop: 4100, fuente: 'a' }), reporte({ valorCop: 4100, fuente: 'a' })],
      tipoVigencia: 'empacado',
      ahora,
    });
    expect(r.confianza).toBeCloseTo(0.3, 10);
    expect(r.fuentes).toBe(1);
  });

  it('PU-CNF-07 una refutación reduce la confianza sin ocultar el precio por sí sola', () => {
    const r1 = reporte({ valorCop: 4100, fuente: 'a' });
    const r2 = reporte({ valorCop: 4100, fuente: 'b' });
    const r = evaluar({
      evidencias: [r1, r2, voto(r1.id, 'c', 'confirmacion'), voto(r2.id, 'd', 'refutacion')],
      tipoVigencia: 'empacado',
      ahora,
    });
    expect(r.confianza).toBeCloseTo((1 - 0.7 * 0.7 * 0.79) * (1 - 0.35 * 0.6), 10);
    expect(r.estado).toBe('advertencia');
  });

  it('PU-CNF-08 un precio confiable pero pasado de su vida media queda con advertencia y caducado deja de ser vigente', () => {
    const viejo = (dias: number) => {
      const r1 = reporte({ valorCop: 4100, fuente: 'a', observadoEn: hace(dias), pesoReputacion: 1 });
      const r2 = reporte({ valorCop: 4100, fuente: 'b', observadoEn: hace(dias), pesoReputacion: 1 });
      return evaluar({ evidencias: [r1, r2, voto(r1.id, 'c', 'confirmacion', dias)], tipoVigencia: 'fresco', ahora });
    };
    expect(viejo(4).estado).toBe('advertencia');
    expect(viejo(8).estado).toBe('no_vigente');
  });

  it('PU-CNF-09 una confirmación reciente renueva un precio envejecido', () => {
    const r1 = reporte({ valorCop: 4100, fuente: 'a', observadoEn: hace(5), pesoReputacion: 1 });
    const r = evaluar({ evidencias: [r1, voto(r1.id, 'b', 'confirmacion', 0), voto(r1.id, 'c', 'confirmacion', 0)], tipoVigencia: 'fresco', ahora });
    expect(r.observadoEn).toEqual(ahora);
  });

  it('PU-CNF-10 con valores en conflicto se publica el grupo de mayor confianza', () => {
    const evidencias = [
      reporte({ valorCop: 4100, fuente: 'a' }),
      reporte({ valorCop: 4120, fuente: 'b' }),
      reporte({ valorCop: 5600, fuente: 'c' }),
    ];
    const r = evaluar({ evidencias, tipoVigencia: 'empacado', ahora });
    expect(r.valorCop).toBe(4110);
    expect(r.gruposAlternativos).toBe(1);
  });

  it('PU-CNF-11 un reporte anómalo queda pendiente hasta que lo corroboran dos fuentes independientes', () => {
    const anomalo = reporte({ valorCop: 900, fuente: 'a', pendiente: true });
    const unaConfirmacion = evaluar({
      evidencias: [anomalo, voto(anomalo.id, 'b', 'confirmacion')],
      tipoVigencia: 'empacado',
      ahora,
    });
    expect(unaConfirmacion.estado).toBe('pendiente');
    const corroborado = evaluar({
      evidencias: [anomalo, voto(anomalo.id, 'b', 'confirmacion'), reporte({ valorCop: 910, fuente: 'c', pendiente: true })],
      tipoVigencia: 'empacado',
      ahora,
    });
    expect(corroborado.estado).not.toBe('pendiente');
  });

  it('PU-CNF-12 sin evidencias no hay precio', () => {
    expect(evaluarPrecio({ evidencias: [], tipoVigencia: 'fresco', ahora })).toBeNull();
  });
});

describe('Modelo de confianza v2 (ADR-0023)', () => {
  it('PU-CNF-13 con dos grupos de precios con confianza, el publicado queda como máximo «con advertencia» (conflicto)', () => {
    const legit = [reporte({ valorCop: 4100, fuente: 'a', pesoReputacion: 0.8 }), reporte({ valorCop: 4100, fuente: 'b', pesoReputacion: 0.8 })];
    const atacantes = [0, 1, 2].map((k) => reporte({ valorCop: 5600, fuente: `x${k}`, pesoReputacion: 0.9 }));
    const r = evaluar({ evidencias: [...legit, ...atacantes], tipoVigencia: 'empacado', ahora });
    expect(r.enConflicto).toBe(true);
    expect(r.estado).toBe('advertencia');
  });

  it('PU-CNF-14 un grupo minoritario de baja confianza (< 0,30) no genera conflicto', () => {
    const r = evaluar({
      evidencias: [reporte({ valorCop: 4100, fuente: 'a', pesoReputacion: 1 }), reporte({ valorCop: 4100, fuente: 'b', pesoReputacion: 1 }), reporte({ valorCop: 4100, fuente: 'c', pesoReputacion: 1 }), reporte({ valorCop: 5600, fuente: 'z', pesoReputacion: 0.4, cercaniaVerificada: false })],
      tipoVigencia: 'empacado',
      ahora,
    });
    expect(r.enConflicto).toBe(false);
    expect(r.estado).toBe('vigente');
  });

  it('PU-CNF-15 solo las fuentes calificadas (reputación ≥ 0,6 y cercanía) corroboran una anomalía: cuentas nuevas no la liberan', () => {
    const sybil = Array.from({ length: 8 }, (_, k) => reporte({ valorCop: 2400, fuente: `s${k}`, pesoReputacion: 0.4, cercaniaVerificada: false, pendiente: true }));
    expect(evaluar({ evidencias: sybil, tipoVigencia: 'empacado', ahora }).estado).toBe('pendiente');
    const calificadas = Array.from({ length: 3 }, (_, k) => reporte({ valorCop: 2400, fuente: `q${k}`, pesoReputacion: 0.7, cercaniaVerificada: true, pendiente: true }));
    expect(evaluar({ evidencias: calificadas, tipoVigencia: 'empacado', ahora }).estado).not.toBe('pendiente');
  });
});
