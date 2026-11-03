import { describe, expect, it } from 'vitest';
import {
  MAX_METODOS_PAGO,
  admiteRenovacion,
  debeRenovar,
  enmascararTelefono,
  etiquetaMetodo,
  marcaTarjeta,
  nuevoPredeterminado,
  numeroTarjetaValido,
  puedeGuardarMetodo,
  type IntentoRenovacion,
  type SuscripcionRenovable,
} from './metodos-pago';

const ahora = new Date('2026-10-23T12:00:00Z');
const horas = (n: number) => new Date(ahora.getTime() + n * 3_600_000);

describe('RN-C10 Métodos de pago guardados', () => {
  it('PU-MDP-01 una cuenta guarda como máximo cinco métodos', () => {
    expect(MAX_METODOS_PAGO).toBe(5);
    expect(puedeGuardarMetodo(4)).toBe(true);
    expect(puedeGuardarMetodo(5)).toBe(false);
  });

  it('PU-MDP-02 al eliminar el predeterminado, pasa a serlo el más reciente de los que quedan', () => {
    const restantes = [
      { id: 'a', creadoEn: horas(-50) },
      { id: 'b', creadoEn: horas(-2) },
      { id: 'c', creadoEn: horas(-10) },
    ];
    expect(nuevoPredeterminado(restantes)).toBe('b');
    expect(nuevoPredeterminado([])).toBeNull();
  });

  it('PU-MDP-03 reconoce la marca de una tarjeta por sus primeros dígitos', () => {
    expect(marcaTarjeta('4242424242424242')).toBe('VISA');
    expect(marcaTarjeta('5555 5555 5555 4444')).toBe('MASTERCARD');
    expect(marcaTarjeta('2223003122003222')).toBe('MASTERCARD');
    expect(marcaTarjeta('378282246310005')).toBe('AMEX');
    expect(marcaTarjeta('6011111111111117')).toBe('OTRA');
  });

  it('PU-MDP-04 valida el número de tarjeta con el algoritmo de Luhn', () => {
    expect(numeroTarjetaValido('4242 4242 4242 4242')).toBe(true);
    expect(numeroTarjetaValido('4111111111111111')).toBe(true);
    expect(numeroTarjetaValido('4242424242424241')).toBe(false);
    expect(numeroTarjetaValido('4242')).toBe(false);
  });

  it('PU-MDP-05 muestra los métodos sin exponer los datos completos', () => {
    expect(enmascararTelefono('3991111111')).toBe('399 ••• 1111');
    expect(etiquetaMetodo({ tipo: 'CARD', marca: 'VISA', ultimos4: '4242' })).toBe('Visa terminada en 4242');
    expect(etiquetaMetodo({ tipo: 'NEQUI', telefono: '3991111111' })).toBe('Nequi 399 ••• 1111');
  });
});

describe('RN-C11 Renovación automática', () => {
  const base = (cambios: Partial<SuscripcionRenovable> = {}): SuscripcionRenovable => ({
    plan: 'comercio',
    periodo: 'mensual',
    estado: 'activa',
    vigenteHasta: horas(10),
    renovacionAutomatica: true,
    metodoPagoId: 'm1',
    ...cambios,
  });
  const intento = (estado: IntentoRenovacion['estado'], hace: number): IntentoRenovacion => ({ estado, creadoEn: horas(-hace) });

  it('PU-REN-01 solo tarjeta y Nequi admiten cobro automático; PSE no', () => {
    expect(admiteRenovacion('CARD')).toBe(true);
    expect(admiteRenovacion('NEQUI')).toBe(true);
    expect(admiteRenovacion('PSE')).toBe(false);
  });

  it('PU-REN-02 se cobra dentro de las 24 horas previas al fin, si está activa, automática y con método', () => {
    expect(debeRenovar(base(), [], ahora)).toBe(true);
    expect(debeRenovar(base({ vigenteHasta: horas(30) }), [], ahora)).toBe(false);
    expect(debeRenovar(base({ vigenteHasta: horas(-1) }), [], ahora)).toBe(false);
    expect(debeRenovar(base({ estado: 'cancelada' }), [], ahora)).toBe(false);
    expect(debeRenovar(base({ renovacionAutomatica: false }), [], ahora)).toBe(false);
    expect(debeRenovar(base({ metodoPagoId: null }), [], ahora)).toBe(false);
  });

  it('PU-REN-03 no repite el cobro si hay uno pendiente o aprobado en la ventana', () => {
    expect(debeRenovar(base(), [intento('pendiente', 1)], ahora)).toBe(false);
    expect(debeRenovar(base(), [intento('aprobado', 2)], ahora)).toBe(false);
  });

  it('PU-REN-04 tras un rechazo reintenta a las 8 horas, como máximo dos intentos', () => {
    expect(debeRenovar(base(), [intento('rechazado', 3)], ahora)).toBe(false);
    expect(debeRenovar(base(), [intento('rechazado', 9)], ahora)).toBe(true);
    expect(debeRenovar(base(), [intento('rechazado', 9), intento('rechazado', 20)], ahora)).toBe(false);
  });
});
