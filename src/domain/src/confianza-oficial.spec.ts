import { describe, expect, it } from 'vitest';
import { evaluarPrecio, type Evidencia } from './confianza';

const ahora = new Date('2026-11-02T15:00:00Z');
const horas = (n: number) => new Date(ahora.getTime() - n * 3_600_000);
let n = 0;

const reporte = (valorCop: number, haceHoras: number, fuente = `cuenta-${++n}`): Evidencia => ({
  id: `r-${++n}`,
  tipo: 'reporte',
  valorCop,
  fuente,
  observadoEn: horas(haceHoras),
  pesoReputacion: 0.8,
  cercaniaVerificada: true,
  pendiente: false,
});

const oficial = (valorCop: number, haceHoras: number): Evidencia => ({
  id: `o-${++n}`,
  tipo: 'oficial',
  valorCop,
  fuente: 'comercio:perfil-1',
  observadoEn: horas(haceHoras),
  pesoReputacion: 1,
  cercaniaVerificada: true,
  pendiente: false,
});

const evaluar = (evidencias: Evidencia[]) => evaluarPrecio({ evidencias, tipoVigencia: 'empacado', ahora })!;

describe('ADR-0012 Precio oficial del comercio como evidencia', () => {
  it('PU-OFI-01 un precio oficial reciente, sin reportes, se publica como vigente', () => {
    const r = evaluar([oficial(9_200, 1)]);
    expect(r).toMatchObject({ valorCop: 9_200, estado: 'vigente', incluyeOficial: true, confirmadoPorComunidad: false, enConflicto: false });
    expect(r.confianza).toBeCloseTo(0.7, 1);
  });

  it('PU-OFI-02 si la comunidad coincide con el oficial, el precio queda confirmado por ambos y gana confianza', () => {
    const r = evaluar([oficial(9_200, 2), reporte(9_200, 1), reporte(9_250, 3)]);
    expect(r).toMatchObject({ valorCop: 9_200, incluyeOficial: true, confirmadoPorComunidad: true, enConflicto: false });
    expect(r.confianza).toBeGreaterThan(0.85);
  });

  it('PU-OFI-03 los reportes anteriores a un cambio oficial que no coinciden con él quedan superados', () => {
    const r = evaluar([reporte(8_500, 30), reporte(8_500, 20), reporte(8_500, 10), oficial(9_200, 1)]);
    expect(r).toMatchObject({ valorCop: 9_200, estado: 'vigente', enConflicto: false, superados: 3 });
  });

  it('PU-OFI-04 los reportes posteriores al oficial que difieren generan conflicto', () => {
    const r = evaluar([oficial(9_200, 20), reporte(8_500, 5), reporte(8_500, 3), reporte(8_500, 1)]);
    expect(r.enConflicto).toBe(true);
    expect(r.estado).not.toBe('vigente');
  });

  it('PU-OFI-05 solo cuenta el precio oficial más reciente', () => {
    const r = evaluar([oficial(8_000, 48), oficial(9_200, 1)]);
    expect(r).toMatchObject({ valorCop: 9_200, gruposAlternativos: 0 });
  });

  it('PU-OFI-06 un precio solo comunitario no se marca como oficial', () => {
    expect(evaluar([reporte(9_200, 1), reporte(9_200, 2)])).toMatchObject({ incluyeOficial: false, confirmadoPorComunidad: false, superados: 0 });
  });
});
