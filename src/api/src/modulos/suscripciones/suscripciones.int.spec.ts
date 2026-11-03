/**
 * Pruebas de integración de los planes de comercio (PI-SUS-*, PI-MDP-*, PI-PAG-*; ADR-0028, ADR-0030, ADR-0031)
 * contra PostgreSQL real. Sin llaves de Wompi, la pasarela es el simulador compatible con su API y sus datos de prueba.
 */
import { EstadoPagoSchema, MiSuscripcionSchema } from '@pj/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cargarConfig } from '../../comun/config';
import * as t from '../../infra/esquema';
import { crearCuenta, crearEstablecimiento, crearProducto, levantarEntorno, pedir, reportar, reporte, type Entorno } from '../../pruebas/entorno';
import { eventoFirmado, PasarelaPagos } from './pasarela';
import { SuscripcionesServicio } from './suscripciones.servicio';

let e: Entorno;
let secreto: string;
let aceptacion: { tokenAceptacion: string; tokenDatosPersonales: string };

const APROBADA = '4242 4242 4242 4242';
const RECHAZADA = '4111 1111 1111 1111';

beforeAll(async () => {
  e = await levantarEntorno();
  secreto = cargarConfig().PAGOS_SECRETO_EVENTOS;
  const c = await crearCuenta(e, { rol: 'comercio' });
  const conf = await pedir(e, 'GET', '/pagos/configuracion', { token: c.token });
  expect(conf.cuerpo.pasarela).toBe('simulada');
  aceptacion = { tokenAceptacion: conf.cuerpo.terminos.tokenAceptacion, tokenDatosPersonales: conf.cuerpo.terminos.tokenDatosPersonales };
});
afterAll(async () => {
  await e?.cerrar();
});

/** Lo que hace el navegador: tokenizar la tarjeta directamente en la pasarela con la llave pública. */
async function tokenizar(numero: string) {
  const r = await pedir(e, 'POST', '/pasarela-simulada/v1/tokens/cards', {
    cuerpo: { number: numero, cvc: '123', exp_month: '12', exp_year: '30', card_holder: 'Comercio de Prueba' },
    encabezados: { authorization: 'Bearer pub_sim_demostracion' },
  });
  expect(r.status).toBe(201);
  return { token: r.cuerpo.data.id as string, marca: r.cuerpo.data.brand as string, ultimos4: r.cuerpo.data.last_four as string };
}

async function pagar(token: string, pago: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return pedir(e, 'POST', '/suscripciones', { token, cuerpo: { plan: 'comercio', periodo: 'mensual', pago, aceptacion, montoCentavos: 100, ...extra } });
}

async function pagarConTarjeta(token: string, numero = APROBADA, extra: Record<string, unknown> = {}, guardar = false) {
  const tarjeta = await tokenizar(numero);
  return pagar(token, { tipo: 'CARD', ...tarjeta, guardar }, extra);
}

async function estadoDe(token: string) {
  const r = await pedir(e, 'GET', '/suscripciones/mia', { token });
  expect(r.status).toBe(200);
  return MiSuscripcionSchema.parse(r.cuerpo);
}

const PSE = { tipo: 'PSE', tipoPersona: 0, tipoDocumento: 'CC', documento: '1094000000', nombre: 'Comercio de Prueba', telefono: '3001234567' };

describe('Checkout de planes (RF-C08, RF-C09)', () => {
  it('PI-SUS-00 el catálogo es público y solo un comercio puede pagar', async () => {
    const planes = await pedir(e, 'GET', '/planes');
    expect(planes.cuerpo.items.map((p: { plan: string }) => p.plan)).toEqual(['esencial', 'comercio', 'multisede']);
    const reportante = await crearCuenta(e);
    expect((await pagarConTarjeta(reportante.token)).status).toBe(403);
  });

  it('PI-SUS-01 tarjeta aprobada: activa el plan, amplía los límites y nunca guarda el número', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    expect((await estadoDe(c.token)).planVigente).toBe('esencial');
    const r = await pagarConTarjeta(c.token);
    expect(r.status).toBe(201);
    expect(EstadoPagoSchema.parse(r.cuerpo).estado).toBe('aprobado');
    expect(await estadoDe(c.token)).toMatchObject({ planVigente: 'comercio', limites: { establecimientos: 3, promocionesPorEstablecimiento: 20 }, suscripcion: { estado: 'activa' } });
    // El monto enviado por el cliente se ignora: sale del catálogo (RN-C09).
    const [p] = await e.db.select().from(t.pago).where(eq(t.pago.referencia, r.cuerpo.referencia));
    expect(p).toMatchObject({ montoCentavos: 2_990_000, metodo: 'CARD', periodo: 'mensual' });
    const filas = [...(await e.db.select().from(t.pago)), ...(await e.db.select().from(t.metodoPago)), ...(await e.db.select().from(t.eventoPago))];
    expect(JSON.stringify(filas)).not.toContain('4242424242424242');
  });

  it('PI-SUS-02 tarjeta rechazada y Nequi: el resultado es el de los datos de prueba de Wompi', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    expect((await pagarConTarjeta(c.token, RECHAZADA)).cuerpo.estado).toBe('rechazado');
    expect((await pagar(c.token, { tipo: 'NEQUI', telefono: '3992222222' })).cuerpo.estado).toBe('rechazado');
    expect((await estadoDe(c.token)).planVigente).toBe('esencial');
    expect((await pagar(c.token, { tipo: 'NEQUI', telefono: '3991111111' })).cuerpo.estado).toBe('aprobado');
    expect((await estadoDe(c.token)).planVigente).toBe('comercio');
  });

  it('PI-SUS-03 PSE: queda pendiente, el titular pasa por su banco y el pago se confirma', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    const bancos = await pedir(e, 'GET', '/pagos/bancos-pse', { token: c.token });
    expect(bancos.cuerpo.items[0]).toMatchObject({ codigo: '1' });
    const r = await pagar(c.token, { ...PSE, banco: '1' });
    expect(r.cuerpo).toMatchObject({ estado: 'pendiente' });
    const banco = new URL(r.cuerpo.urlPagoAsincrono as string);
    expect((await e.app.inject({ method: 'GET', url: `${banco.pathname}${banco.search}` })).statusCode).toBe(200);
    const confirmar = await e.app.inject({ method: 'GET', url: `/api/v1/pasarela-simulada/pse/confirmar${banco.search}` });
    expect(confirmar.statusCode).toBe(303);
    expect((await pedir(e, 'GET', `/pagos/${r.cuerpo.referencia}`, { token: c.token })).cuerpo.estado).toBe('aprobado');
    // Otro comercio no puede consultar ese pago.
    const otro = await crearCuenta(e, { rol: 'comercio' });
    expect((await pedir(e, 'GET', `/pagos/${r.cuerpo.referencia}`, { token: otro.token })).status).toBe(404);
  });

  it('PI-SUS-04 no se puede pagar otro plan mientras uno sigue vigente; renovar extiende desde la fecha de fin', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    await pagarConTarjeta(c.token);
    expect((await pagarConTarjeta(c.token, APROBADA, { plan: 'multisede' })).status).toBe(409);
    const antes = (await estadoDe(c.token)).suscripcion!.vigenteHasta!;
    await pagarConTarjeta(c.token, APROBADA, { periodo: 'anual' });
    const despues = (await estadoDe(c.token)).suscripcion!.vigenteHasta!;
    expect(new Date(despues).getUTCFullYear() - new Date(antes).getUTCFullYear()).toBe(1);
  });

  it('PI-SUS-05 al vencer vuelve a Esencial; cancelar conserva los beneficios hasta la fecha de fin', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    await pagarConTarjeta(c.token, APROBADA, { plan: 'multisede' });
    expect((await pedir(e, 'POST', '/suscripciones/cancelacion', { token: c.token })).status).toBe(204);
    expect(await estadoDe(c.token)).toMatchObject({ planVigente: 'multisede', suscripcion: { estado: 'cancelada' } });
    e.reloj.avanzarDias(32);
    await e.app.get(SuscripcionesServicio).tareaPeriodica();
    expect(await estadoDe(c.token)).toMatchObject({ planVigente: 'esencial', suscripcion: { estado: 'vencida' } });
    e.reloj.avanzarDias(-32);
  });

  it('PI-SUS-06 historial de pagos por páginas, del más reciente al más antiguo', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    await pagarConTarjeta(c.token, RECHAZADA);
    await pagar(c.token, { tipo: 'NEQUI', telefono: '3992222222' });
    await pagarConTarjeta(c.token);
    const p1 = await pedir(e, 'GET', '/pagos?pagina=1&tamano=2', { token: c.token });
    expect(p1.cuerpo.total).toBe(3);
    expect(p1.cuerpo.items.map((x: { estado: string }) => x.estado)).toEqual(['aprobado', 'rechazado']);
    const p2 = await pedir(e, 'GET', '/pagos?pagina=2&tamano=2', { token: c.token });
    expect(p2.cuerpo.items).toHaveLength(1);
  });
});

describe('Métodos de pago y renovación automática (RF-C12, RF-C13)', () => {
  it('PI-MDP-01 guardar tarjeta y Nequi, elegir el predeterminado y eliminar', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    const tarjeta = await tokenizar(APROBADA);
    const m1 = await pedir(e, 'POST', '/metodos-pago', { token: c.token, cuerpo: { tipo: 'CARD', ...tarjeta, aceptacion } });
    expect(m1.cuerpo).toMatchObject({ etiqueta: 'Visa terminada en 4242', predeterminado: true, estado: 'activo' });
    const m2 = await pedir(e, 'POST', '/metodos-pago', { token: c.token, cuerpo: { tipo: 'NEQUI', telefono: '3991111111', aceptacion } });
    expect(m2.cuerpo).toMatchObject({ etiqueta: 'Nequi 399 ••• 1111', predeterminado: false, estado: 'activo' });
    expect((await pedir(e, 'POST', `/metodos-pago/${m2.cuerpo.id}/predeterminado`, { token: c.token })).status).toBe(204);
    expect((await pedir(e, 'DELETE', `/metodos-pago/${m2.cuerpo.id}`, { token: c.token })).status).toBe(204);
    const lista = await pedir(e, 'GET', '/metodos-pago', { token: c.token });
    expect(lista.cuerpo.items).toHaveLength(1);
    expect(lista.cuerpo.items[0]).toMatchObject({ id: m1.cuerpo.id, predeterminado: true });
    // Nequi rechaza la inscripción del número de prueba que rechaza.
    expect((await pedir(e, 'POST', '/metodos-pago', { token: c.token, cuerpo: { tipo: 'NEQUI', telefono: '3992222222', aceptacion } })).status).toBe(422);
  });

  it('PI-MDP-02 una cuenta guarda como máximo cinco métodos', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    for (let i = 0; i < 5; i++) {
      expect((await pedir(e, 'POST', '/metodos-pago', { token: c.token, cuerpo: { tipo: 'CARD', ...(await tokenizar(APROBADA)), aceptacion } })).status).toBe(201);
    }
    expect((await pedir(e, 'POST', '/metodos-pago', { token: c.token, cuerpo: { tipo: 'CARD', ...(await tokenizar(APROBADA)), aceptacion } })).status).toBe(409);
  });

  it('PI-MDP-03 pagar guardando la tarjeta activa la renovación automática y el worker cobra el periodo siguiente', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    const r = await pagarConTarjeta(c.token, APROBADA, { renovacionAutomatica: true }, true);
    expect(r.cuerpo.estado).toBe('aprobado');
    const antes = await estadoDe(c.token);
    expect(antes.suscripcion).toMatchObject({ renovacionAutomatica: true });
    expect(antes.suscripcion!.metodoPagoId).not.toBeNull();

    const fin = new Date(antes.suscripcion!.vigenteHasta!);
    const original = e.reloj.ahora();
    e.reloj.fijar(new Date(fin.getTime() - 12 * 3_600_000));
    const resultado = await e.app.get(SuscripcionesServicio).tareaPeriodica();
    expect(resultado.renovadas).toBeGreaterThanOrEqual(1);
    // Una segunda pasada no vuelve a cobrar (RN-C11).
    await e.app.get(SuscripcionesServicio).tareaPeriodica();
    const despues = await estadoDe(c.token);
    expect(new Date(despues.suscripcion!.vigenteHasta!).getTime()).toBeGreaterThan(fin.getTime());
    const historial = await pedir(e, 'GET', '/pagos', { token: c.token });
    expect(historial.cuerpo.items.filter((p: { automatico: boolean }) => p.automatico)).toHaveLength(1);
    e.reloj.fijar(original);
  });

  it('PI-MDP-04 eliminar el método de la renovación la desactiva', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    await pagarConTarjeta(c.token, APROBADA, { renovacionAutomatica: true }, true);
    const { suscripcion } = await estadoDe(c.token);
    await pedir(e, 'DELETE', `/metodos-pago/${suscripcion!.metodoPagoId}`, { token: c.token });
    expect((await estadoDe(c.token)).suscripcion).toMatchObject({ renovacionAutomatica: false, metodoPagoId: null });
  });
});

describe('Confirmación de pagos (ADR-0030)', () => {
  async function psePendiente() {
    const c = await crearCuenta(e, { rol: 'comercio' });
    const r = await pagar(c.token, { ...PSE, banco: '1' });
    return { c, referencia: r.cuerpo.referencia as string };
  }
  const evento = (referencia: string, montoCentavos: number, id = `tx-${referencia}`) => eventoFirmado({ id, referencia, estado: 'APPROVED', montoCentavos, moneda: 'COP' }, secreto);

  it('PI-PAG-01 EC-14 un evento con firma inválida se rechaza sin cambiar nada', async () => {
    const { c, referencia } = await psePendiente();
    const falso = eventoFirmado({ id: 'tx-falsa', referencia, estado: 'APPROVED', montoCentavos: 2_990_000, moneda: 'COP' }, 'otro-secreto-de-un-atacante');
    expect((await pedir(e, 'POST', '/pagos/eventos', { cuerpo: falso })).status).toBe(401);
    expect((await pedir(e, 'POST', '/pagos/eventos', { cuerpo: { ...evento(referencia, 2_990_000), timestamp: 1 } })).status).toBe(401);
    expect(await estadoDe(c.token)).toMatchObject({ planVigente: 'esencial', suscripcion: { estado: 'pendiente_pago' } });
  });

  it('PI-PAG-02 EC-15 un evento repetido y la conciliación del mismo pago lo aplican una sola vez', async () => {
    const { c, referencia } = await psePendiente();
    const resultados = [];
    for (let i = 0; i < 3; i++) resultados.push((await pedir(e, 'POST', '/pagos/eventos', { cuerpo: evento(referencia, 2_990_000) })).cuerpo.resultado);
    expect(resultados).toEqual(['aplicado', 'repetido', 'repetido']);
    const vigencia = (await estadoDe(c.token)).suscripcion!.vigenteHasta;
    const conciliacion = await e.app
      .get(SuscripcionesServicio)
      .aplicarTransaccion({ id: `tx-${referencia}`, referencia, estado: 'APPROVED', montoCentavos: 2_990_000, moneda: 'COP' }, { origen: 'conciliacion' });
    expect(conciliacion).toBe('repetido');
    expect((await estadoDe(c.token)).suscripcion!.vigenteHasta).toBe(vigencia);
  });

  it('PI-PAG-02b un evento con un monto distinto del pago preparado no activa nada', async () => {
    const { c, referencia } = await psePendiente();
    expect((await pedir(e, 'POST', '/pagos/eventos', { cuerpo: evento(referencia, 100) })).cuerpo.resultado).toBe('no_coincide');
    expect((await estadoDe(c.token)).planVigente).toBe('esencial');
  });

  it('PI-PAG-03 EC-16 si la pasarela no responde, solo falla el pago; la comparación sigue operando', async () => {
    const pasarela = e.app.get(PasarelaPagos);
    const original = pasarela.crearTransaccion.bind(pasarela);
    pasarela.crearTransaccion = () => Promise.reject(new Error('pasarela caída'));
    try {
      const c = await crearCuenta(e, { rol: 'comercio' });
      const r = await pagar(c.token, { tipo: 'NEQUI', telefono: '3991111111' });
      expect(r.status).toBe(503);
      const historial = await pedir(e, 'GET', '/pagos', { token: c.token });
      expect(historial.cuerpo.items[0].estado).toBe('abandonado');

      const { presentaciones } = await crearProducto(e.db, 'Arroz de prueba de pagos', [{ cantidad: 1, unidad: 'kg' }]);
      const est = await crearEstablecimiento(e.db, 'Tienda de prueba de pagos', 4.5339, -75.6811);
      const autor = await crearCuenta(e, { aceptados: 20 });
      await reportar(e, autor.token, reporte(presentaciones[0]!.id, est.id, 4200, e.reloj.ahora()));
      const comparacion = await pedir(e, 'GET', `/comparaciones?presentacion=${presentaciones[0]!.id}`);
      expect(comparacion.status).toBe(200);
      expect(comparacion.cuerpo.items.length).toBe(1);
    } finally {
      pasarela.crearTransaccion = original;
    }
  });
});
