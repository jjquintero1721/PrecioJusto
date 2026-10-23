/**
 * Pruebas de integración de las suscripciones prepagadas (PI-SUS-*, PI-PAG-*; ADR-0028 a ADR-0030)
 * contra PostgreSQL real, con la pasarela simulada.
 */
import { randomUUID } from 'node:crypto';
import { MiSuscripcionSchema } from '@pj/contracts';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cargarConfig } from '../../comun/config';
import * as t from '../../infra/esquema';
import { crearCuenta, crearEstablecimiento, crearProducto, levantarEntorno, pedir, reportar, reporte, type Entorno } from '../../pruebas/entorno';
import { eventoFirmado, PasarelaPagos } from './pasarela';
import { SuscripcionesServicio } from './suscripciones.servicio';

let e: Entorno;
let secreto: string;

beforeAll(async () => {
  e = await levantarEntorno();
  secreto = cargarConfig().PAGOS_SECRETO_EVENTOS;
});
afterAll(async () => {
  await e?.cerrar();
});

/** Ruta relativa de la API a partir de una URL absoluta devuelta por la pasarela simulada. */
const ruta = (url: string) => {
  const u = new URL(url);
  return `${u.pathname.replace('/api/v1', '')}${u.search.replaceAll('&amp;', '&')}`;
};

async function iniciar(token: string, plan = 'comercio', periodo = 'mensual') {
  return pedir(e, 'POST', '/suscripciones', { token, cuerpo: { plan, periodo, montoCentavos: 100 } });
}

async function estadoDe(token: string) {
  const r = await pedir(e, 'GET', '/suscripciones/mia', { token });
  expect(r.status).toBe(200);
  return MiSuscripcionSchema.parse(r.cuerpo);
}

function evento(referencia: string, montoCentavos: number, estado: 'APPROVED' | 'DECLINED' = 'APPROVED', id = `tx-${randomUUID()}`) {
  return eventoFirmado({ id, referencia, estado, montoCentavos, moneda: 'COP' }, secreto);
}

describe('Suscripciones prepagadas (RF-C08 a RF-C10)', () => {
  it('PI-SUS-00 el catálogo de planes es público y solo un comercio puede contratar', async () => {
    const planes = await pedir(e, 'GET', '/planes');
    expect(planes.status).toBe(200);
    expect(planes.cuerpo.items.map((p: { plan: string }) => p.plan)).toEqual(['esencial', 'comercio', 'multisede']);
    const reportante = await crearCuenta(e);
    expect((await iniciar(reportante.token)).status).toBe(403);
  });

  it('PI-SUS-01 un pago aprobado en la pasarela simulada activa el plan y amplía los límites', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    expect(await estadoDe(c.token)).toMatchObject({ planVigente: 'esencial', limites: { establecimientos: 1, promocionesPorEstablecimiento: 3 }, suscripcion: null });

    const inicio = await iniciar(c.token);
    expect(inicio.status).toBe(201);
    // El monto enviado por el cliente se ignora: sale del catálogo (RN-C09).
    const [p] = await e.db.select().from(t.pago).where(eq(t.pago.referencia, inicio.cuerpo.referencia));
    expect(p).toMatchObject({ montoCentavos: 2_990_000, moneda: 'COP', estado: 'pendiente', pasarela: 'simulada' });

    const pagina = await e.app.inject({ method: 'GET', url: `/api/v1${ruta(inicio.cuerpo.urlPago)}` });
    expect(pagina.statusCode).toBe(200);
    expect(pagina.body).toContain('no se cobra dinero real');
    const enlace = /href="(\/api\/v1\/pasarela-simulada\/confirmar[^"]+aprobar)"/.exec(pagina.body)![1]!;
    const confirmar = await e.app.inject({ method: 'GET', url: enlace.replaceAll('&amp;', '&') });
    expect(confirmar.statusCode).toBe(303);

    const estado = await estadoDe(c.token);
    expect(estado).toMatchObject({ planVigente: 'comercio', limites: { establecimientos: 3, promocionesPorEstablecimiento: 20 }, suscripcion: { estado: 'activa' } });
    expect(estado.pagos[0]!.estado).toBe('aprobado');
    expect(new Date(estado.suscripcion!.vigenteHasta!).getTime() - e.reloj.ahora().getTime()).toBeGreaterThan(27 * 86_400_000);
  });

  it('PI-SUS-02 al vencer, la cuenta vuelve a Esencial; cancelar conserva los beneficios hasta la fecha de fin', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    const inicio = await iniciar(c.token, 'multisede', 'mensual');
    expect((await pedir(e, 'POST', '/pagos/eventos', { cuerpo: evento(inicio.cuerpo.referencia, 7_990_000) })).cuerpo.resultado).toBe('aplicado');
    expect((await pedir(e, 'POST', '/suscripciones/cancelacion', { token: c.token })).status).toBe(204);
    expect(await estadoDe(c.token)).toMatchObject({ planVigente: 'multisede', suscripcion: { estado: 'cancelada' } });

    e.reloj.avanzarDias(32);
    const r = await e.app.get(SuscripcionesServicio).tareaPeriodica();
    expect(r.vencidas).toBeGreaterThanOrEqual(1);
    expect(await estadoDe(c.token)).toMatchObject({ planVigente: 'esencial', suscripcion: { estado: 'vencida' } });
    e.reloj.avanzarDias(-32);
  });

  it('PI-SUS-03 no se puede contratar otro plan mientras uno sigue vigente', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    const inicio = await iniciar(c.token);
    await pedir(e, 'POST', '/pagos/eventos', { cuerpo: evento(inicio.cuerpo.referencia, 2_990_000) });
    expect((await iniciar(c.token, 'multisede')).status).toBe(409);
    // Renovar el mismo plan sí se permite y extiende desde la fecha de fin vigente (RN-C07).
    const antes = (await estadoDe(c.token)).suscripcion!.vigenteHasta!;
    const renovacion = await iniciar(c.token, 'comercio', 'anual');
    await pedir(e, 'POST', '/pagos/eventos', { cuerpo: evento(renovacion.cuerpo.referencia, 29_900_000) });
    const despues = (await estadoDe(c.token)).suscripcion!.vigenteHasta!;
    expect(new Date(despues).getUTCFullYear() - new Date(antes).getUTCFullYear()).toBe(1);
  });
});

describe('Confirmación de pagos (ADR-0030)', () => {
  it('PI-PAG-01 EC-14 un evento con firma inválida se rechaza sin cambiar nada', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    const inicio = await iniciar(c.token);
    const falso = eventoFirmado({ id: 'tx-falsa', referencia: inicio.cuerpo.referencia, estado: 'APPROVED', montoCentavos: 2_990_000, moneda: 'COP' }, 'otro-secreto-de-un-atacante');
    expect((await pedir(e, 'POST', '/pagos/eventos', { cuerpo: falso })).status).toBe(401);
    const manipulado = { ...evento(inicio.cuerpo.referencia, 2_990_000), timestamp: 1 };
    expect((await pedir(e, 'POST', '/pagos/eventos', { cuerpo: manipulado })).status).toBe(401);
    expect(await estadoDe(c.token)).toMatchObject({ planVigente: 'esencial', suscripcion: { estado: 'pendiente_pago' } });
  });

  it('PI-PAG-02 EC-15 un evento repetido y la conciliación del mismo pago lo aplican una sola vez', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    const inicio = await iniciar(c.token);
    const ev = evento(inicio.cuerpo.referencia, 2_990_000, 'APPROVED', 'tx-repetida');
    const resultados = [];
    for (let i = 0; i < 3; i++) resultados.push((await pedir(e, 'POST', '/pagos/eventos', { cuerpo: ev })).cuerpo.resultado);
    expect(resultados).toEqual(['aplicado', 'repetido', 'repetido']);
    const vigencia = (await estadoDe(c.token)).suscripcion!.vigenteHasta;

    const conciliacion = await e.app
      .get(SuscripcionesServicio)
      .aplicarTransaccion({ id: 'tx-repetida', referencia: inicio.cuerpo.referencia, estado: 'APPROVED', montoCentavos: 2_990_000, moneda: 'COP' }, { origen: 'conciliacion' });
    expect(conciliacion).toBe('repetido');
    expect((await estadoDe(c.token)).suscripcion!.vigenteHasta).toBe(vigencia);
  });

  it('PI-PAG-02b un evento con un monto distinto del pago preparado no activa nada', async () => {
    const c = await crearCuenta(e, { rol: 'comercio' });
    const inicio = await iniciar(c.token);
    expect((await pedir(e, 'POST', '/pagos/eventos', { cuerpo: evento(inicio.cuerpo.referencia, 100) })).cuerpo.resultado).toBe('no_coincide');
    expect((await estadoDe(c.token)).planVigente).toBe('esencial');
  });

  it('PI-PAG-03 EC-16 si la pasarela no responde, solo falla el pago; la comparación sigue operando', async () => {
    const pasarela = e.app.get(PasarelaPagos);
    const original = pasarela.prepararPago.bind(pasarela);
    pasarela.prepararPago = () => Promise.reject(new Error('pasarela caída'));
    try {
      const c = await crearCuenta(e, { rol: 'comercio' });
      const r = await iniciar(c.token);
      expect(r.status).toBe(503);
      expect((await estadoDe(c.token)).pagos[0]!.estado).toBe('abandonado');

      const { presentaciones } = await crearProducto(e.db, 'Arroz de prueba de pagos', [{ cantidad: 1, unidad: 'kg' }]);
      const est = await crearEstablecimiento(e.db, 'Tienda de prueba de pagos', 4.5339, -75.6811);
      const autor = await crearCuenta(e, { aceptados: 20 });
      await reportar(e, autor.token, reporte(presentaciones[0]!.id, est.id, 4200, e.reloj.ahora()));
      const comparacion = await pedir(e, 'GET', `/comparaciones?presentacion=${presentaciones[0]!.id}`);
      expect(comparacion.status).toBe(200);
      expect(comparacion.cuerpo.items.length).toBe(1);
    } finally {
      pasarela.prepararPago = original;
    }
  });
});
