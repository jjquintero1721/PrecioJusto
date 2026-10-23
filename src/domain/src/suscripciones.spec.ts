import { describe, expect, it } from 'vitest';
import { ErrorDominio } from './errores';
import {
  PLANES,
  aplicarPago,
  cancelarSuscripcion,
  coincidePago,
  excedentes,
  extenderVigencia,
  planVigente,
  precioPlan,
  puedeAgregar,
  referenciaPago,
  vencerSuscripcion,
  type Suscripcion,
} from './suscripciones';

const ahora = new Date('2026-10-22T12:00:00Z');
const dias = (n: number) => new Date(ahora.getTime() + n * 86_400_000);
const base = (cambios: Partial<Suscripcion> = {}): Suscripcion => ({ plan: 'comercio', periodo: 'mensual', estado: 'activa', vigenteHasta: dias(10), ...cambios });

describe('RN-C05 Planes y límites', () => {
  it('PU-SUS-01 cada plan define sus límites y sus precios mensual y anual en pesos', () => {
    expect(PLANES.esencial).toMatchObject({ establecimientos: 1, promocionesPorEstablecimiento: 3, precio: { mensual: 0, anual: 0 } });
    expect(PLANES.comercio).toMatchObject({ establecimientos: 3, promocionesPorEstablecimiento: 20, precio: { mensual: 29_900, anual: 299_000 } });
    expect(PLANES.multisede).toMatchObject({ establecimientos: 15, promocionesPorEstablecimiento: 20, precio: { mensual: 79_900, anual: 799_000 } });
  });

  it('PU-SUS-02 el monto de un pago se calcula en centavos desde el catálogo', () => {
    expect(precioPlan('comercio', 'mensual')).toEqual({ montoCentavos: 2_990_000, moneda: 'COP' });
    expect(precioPlan('multisede', 'anual')).toEqual({ montoCentavos: 79_900_000, moneda: 'COP' });
  });

  it('PU-SUS-03 sin suscripción vigente la cuenta tiene el plan Esencial', () => {
    expect(planVigente(null, ahora)).toBe('esencial');
    expect(planVigente(base({ estado: 'pendiente_pago', vigenteHasta: null }), ahora)).toBe('esencial');
    expect(planVigente(base({ vigenteHasta: dias(-1) }), ahora)).toBe('esencial');
    expect(planVigente(base({ estado: 'vencida', vigenteHasta: dias(-1) }), ahora)).toBe('esencial');
  });

  it('PU-SUS-04 una suscripción activa o cancelada conserva su plan hasta la fecha de fin', () => {
    expect(planVigente(base(), ahora)).toBe('comercio');
    expect(planVigente(base({ plan: 'multisede', estado: 'cancelada' }), ahora)).toBe('multisede');
  });
});

describe('RF-C11 Aplicación de los límites', () => {
  it('PU-SUS-05 permite agregar mientras no se alcance el límite del plan', () => {
    expect(puedeAgregar(PLANES.esencial.establecimientos, 0)).toBe(true);
    expect(puedeAgregar(PLANES.esencial.establecimientos, 1)).toBe(false);
    expect(puedeAgregar(PLANES.comercio.promocionesPorEstablecimiento, 19)).toBe(true);
    expect(puedeAgregar(PLANES.comercio.promocionesPorEstablecimiento, 20)).toBe(false);
  });
});

describe('RN-C07 Vigencia', () => {
  it('PU-SUS-06 un pago extiende un mes o doce meses desde la fecha de fin vigente', () => {
    const fin = new Date('2026-11-15T00:00:00Z');
    expect(extenderVigencia(fin, 'mensual', ahora)).toEqual(new Date('2026-12-15T00:00:00Z'));
    expect(extenderVigencia(fin, 'anual', ahora)).toEqual(new Date('2027-11-15T00:00:00Z'));
  });

  it('PU-SUS-07 si no hay vigencia o ya venció, se cuenta desde el pago', () => {
    expect(extenderVigencia(null, 'mensual', ahora)).toEqual(new Date('2026-11-22T12:00:00Z'));
    expect(extenderVigencia(dias(-30), 'anual', ahora)).toEqual(new Date('2027-10-22T12:00:00Z'));
  });

  it('PU-SUS-08 al sumar un mes se respeta el último día del mes siguiente', () => {
    expect(extenderVigencia(new Date('2027-01-31T00:00:00Z'), 'mensual', new Date('2027-01-10T00:00:00Z'))).toEqual(new Date('2027-02-28T00:00:00Z'));
  });
});

describe('RN-C09 Integridad de los pagos', () => {
  it('PU-SUS-09 un pago aprobado activa la suscripción pendiente', () => {
    const r = aplicarPago(base({ estado: 'pendiente_pago', vigenteHasta: null }), { aplicadoEn: null }, ahora);
    expect(r.aplicado).toBe(true);
    expect(r.suscripcion).toMatchObject({ estado: 'activa', vigenteHasta: new Date('2026-11-22T12:00:00Z') });
  });

  it('PU-SUS-10 aplicar un pago ya aplicado no extiende la vigencia otra vez (idempotencia)', () => {
    const s = base();
    const r = aplicarPago(s, { aplicadoEn: dias(-1) }, ahora);
    expect(r.aplicado).toBe(false);
    expect(r.suscripcion).toEqual(s);
  });

  it('PU-SUS-11 pagar un periodo nuevo reactiva una suscripción cancelada o vencida', () => {
    expect(aplicarPago(base({ estado: 'cancelada' }), { aplicadoEn: null }, ahora).suscripcion.estado).toBe('activa');
    expect(aplicarPago(base({ estado: 'vencida', vigenteHasta: dias(-3) }), { aplicadoEn: null }, ahora).suscripcion.estado).toBe('activa');
  });

  it('PU-SUS-12 la referencia de un pago es única por suscripción y número de pago', () => {
    expect(referenciaPago('5b0e', 1)).toBe('PJ-5b0e-1');
    expect(referenciaPago('5b0e', 2)).not.toBe(referenciaPago('5b0e', 1));
  });

  it('PU-SUS-13 un evento solo coincide si la referencia, el monto y la moneda son los del pago preparado', () => {
    const pago = { referencia: 'PJ-5b0e-1', montoCentavos: 2_990_000, moneda: 'COP' };
    expect(coincidePago(pago, { referencia: 'PJ-5b0e-1', montoCentavos: 2_990_000, moneda: 'COP' })).toBe(true);
    expect(coincidePago(pago, { referencia: 'PJ-5b0e-1', montoCentavos: 100, moneda: 'COP' })).toBe(false);
    expect(coincidePago(pago, { referencia: 'PJ-5b0e-1', montoCentavos: 2_990_000, moneda: 'USD' })).toBe(false);
    expect(coincidePago(pago, { referencia: 'PJ-otro-1', montoCentavos: 2_990_000, moneda: 'COP' })).toBe(false);
  });
});

describe('RN-C07 y RN-C08 Cancelación y vencimiento', () => {
  it('PU-SUS-14 cancelar conserva la fecha de fin; solo se cancela una suscripción activa', () => {
    expect(cancelarSuscripcion(base())).toMatchObject({ estado: 'cancelada', vigenteHasta: dias(10) });
    expect(() => cancelarSuscripcion(base({ estado: 'pendiente_pago', vigenteHasta: null }))).toThrow(ErrorDominio);
    expect(() => cancelarSuscripcion(base({ estado: 'vencida' }))).toThrow(ErrorDominio);
  });

  it('PU-SUS-15 al llegar la fecha de fin una suscripción activa o cancelada vence', () => {
    expect(vencerSuscripcion(base({ vigenteHasta: dias(-0.01) }), ahora).estado).toBe('vencida');
    expect(vencerSuscripcion(base({ estado: 'cancelada', vigenteHasta: ahora }), ahora).estado).toBe('vencida');
    expect(vencerSuscripcion(base(), ahora).estado).toBe('activa');
    expect(vencerSuscripcion(base({ estado: 'pendiente_pago', vigenteHasta: null }), ahora).estado).toBe('pendiente_pago');
  });

  it('PU-SUS-16 lo que excede el límite se pausa empezando por lo más reciente', () => {
    const promos = [
      { id: 'a', creadoEn: dias(-5) },
      { id: 'b', creadoEn: dias(-1) },
      { id: 'c', creadoEn: dias(-9) },
      { id: 'd', creadoEn: dias(-3) },
    ];
    expect(excedentes(promos, 3).map((p) => p.id)).toEqual(['b']);
    expect(excedentes(promos, 1).map((p) => p.id).sort()).toEqual(['a', 'b', 'd']);
    expect(excedentes(promos, 10)).toEqual([]);
  });
});
