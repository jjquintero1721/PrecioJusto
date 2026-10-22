import { describe, expect, it } from 'vitest';
import { distanciaMetros, duplicadosCercanos, redondearCoordenada, verificarCercania } from './geo';

const plazaBolivar = { lat: 4.53389, lon: -75.68111 }; // Armenia, Quindío
const desplazar = (p: { lat: number; lon: number }, metrosNorte: number) => ({ lat: p.lat + metrosNorte / 111_195, lon: p.lon });

describe('RN-10 / RN-11 Geografía', () => {
  it('PU-GEO-01 calcula distancias con la fórmula del haversine', () => {
    expect(distanciaMetros(plazaBolivar, plazaBolivar)).toBe(0);
    expect(distanciaMetros(plazaBolivar, desplazar(plazaBolivar, 100))).toBeCloseTo(100, 0);
    expect(distanciaMetros({ lat: 4.53389, lon: -75.68111 }, { lat: 4.4518, lon: -75.7714 })).toBeGreaterThan(13_000);
  });

  it('PU-DUP-01 propone como duplicados los establecimientos a menos de 75 m con nombre similar (≥ 0,7)', () => {
    const existentes = [
      { id: 'a', nombre: 'Tienda Don Hernando', ubicacion: desplazar(plazaBolivar, 40) },
      { id: 'b', nombre: 'Tienda Don Hernando', ubicacion: desplazar(plazaBolivar, 300) },
      { id: 'c', nombre: 'Panadería La Espiga', ubicacion: desplazar(plazaBolivar, 20) },
    ];
    const r = duplicadosCercanos({ nombre: 'tienda don hernando', ubicacion: plazaBolivar }, existentes);
    expect(r.map((x) => x.id)).toEqual(['a']);
    expect(r[0]!.distanciaM).toBeCloseTo(40, 0);
  });

  it('PU-DUP-02 no hay duplicados si no existen establecimientos cercanos', () => {
    expect(duplicadosCercanos({ nombre: 'X', ubicacion: plazaBolivar }, [])).toEqual([]);
  });

  it('PU-CER-01 la cercanía se verifica en el dispositivo: ≤ 150 m con precisión alta o media', () => {
    expect(verificarCercania(desplazar(plazaBolivar, 120), plazaBolivar, 15)).toEqual({ cercaniaVerificada: true, precision: 'alta' });
    expect(verificarCercania(desplazar(plazaBolivar, 120), plazaBolivar, 80)).toEqual({ cercaniaVerificada: true, precision: 'media' });
    expect(verificarCercania(desplazar(plazaBolivar, 120), plazaBolivar, 500)).toEqual({ cercaniaVerificada: false, precision: 'baja' });
    expect(verificarCercania(desplazar(plazaBolivar, 400), plazaBolivar, 10).cercaniaVerificada).toBe(false);
  });

  it('PU-CER-02 redondea coordenadas a 3 decimales para consultas efímeras (≈ 110 m)', () => {
    expect(redondearCoordenada(4.533891234)).toBe(4.534);
    expect(redondearCoordenada(-75.681114)).toBe(-75.681);
  });
});
