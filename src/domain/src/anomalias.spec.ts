import { describe, expect, it } from 'vitest';
import { bandaDesdeReferencia, detectarAnomalia, estadisticaRobusta } from './anomalias';

describe('RN-07 Detección de anomalías', () => {
  it('PU-ANO-01 calcula mediana y MAD', () => {
    expect(estadisticaRobusta([8000, 8200, 8400, 8100, 30000])).toEqual({ mediana: 8200, mad: 200, n: 5 });
  });

  it('PU-ANO-02 marca como anómalo un valor con desviación robusta > 3,5', () => {
    const est = estadisticaRobusta([8000, 8200, 8400, 8100, 8300, 8250]);
    expect(detectarAnomalia(8350, { estadistica: est }).anomalo).toBe(false);
    const r = detectarAnomalia(82000, { estadistica: est });
    expect(r.anomalo).toBe(true);
    expect(r.motivo).toBe('desviacion');
    expect(r.desviacion).toBeGreaterThan(3.5);
  });

  it('PU-ANO-03 evita la división por cero cuando casi todos los valores son iguales (MAD mínima del 2 %)', () => {
    const est = estadisticaRobusta([5000, 5000, 5000, 5000, 5000]);
    expect(detectarAnomalia(5200, { estadistica: est }).anomalo).toBe(false);
    expect(detectarAnomalia(9000, { estadistica: est }).anomalo).toBe(true);
  });

  it('PU-ANO-04 con menos de 5 observaciones usa la banda de referencia mayorista (SIPSA)', () => {
    const est = estadisticaRobusta([3000, 3100]);
    const banda = bandaDesdeReferencia(2500);
    expect(banda).toEqual({ min: 2000, max: 7500 });
    expect(detectarAnomalia(3200, { estadistica: est, banda }).anomalo).toBe(false);
    expect(detectarAnomalia(900, { estadistica: est, banda })).toMatchObject({ anomalo: true, motivo: 'fuera_de_banda' });
  });

  it('PU-ANO-05 sin estadística ni banda usa la mediana de la categoría (×3 o ÷3)', () => {
    expect(detectarAnomalia(10000, { medianaCategoria: 4000 }).anomalo).toBe(false);
    expect(detectarAnomalia(13000, { medianaCategoria: 4000 })).toMatchObject({ anomalo: true, motivo: 'categoria' });
    expect(detectarAnomalia(1200, { medianaCategoria: 4000 }).anomalo).toBe(true);
  });

  it('PU-ANO-06 sin ninguna referencia no se puede juzgar y no se marca', () => {
    expect(detectarAnomalia(4000, {})).toEqual({ anomalo: false, motivo: 'sin_referencia' });
  });
});

describe('RN-07 v2: referencia del propio par (ADR-0023)', () => {
  // Dispersión realista entre tiendas (±20 %): 10 900 es plausible a nivel de ciudad (z ≈ 2,2).
  const est = estadisticaRobusta([6800, 7200, 7600, 8000, 8200, 8400, 8800, 9200, 9600, 10_000]);

  it('PU-ANO-07 marca un cambio mayor al 25 % frente al precio establecido del par aunque sea plausible en la ciudad', () => {
    const r = detectarAnomalia(10_900, { estadistica: est, precioDelPar: { precioUnidad: 8000, fuentes: 2 } });
    expect(r).toMatchObject({ anomalo: true, motivo: 'cambio_frente_al_par' });
    expect(detectarAnomalia(10_900, { estadistica: est }).anomalo).toBe(false);
  });

  it('PU-ANO-08 tolera cambios reales moderados (≤ 25 %) y no usa pares sin precio establecido (< 2 fuentes)', () => {
    expect(detectarAnomalia(9600, { estadistica: est, precioDelPar: { precioUnidad: 8000, fuentes: 3 } }).anomalo).toBe(false);
    expect(detectarAnomalia(10_900, { estadistica: est, precioDelPar: { precioUnidad: 8000, fuentes: 1 } }).anomalo).toBe(false);
  });
});
