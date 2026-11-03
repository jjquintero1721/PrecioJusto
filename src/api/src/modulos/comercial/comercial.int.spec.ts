/**
 * Pruebas de integración del módulo comercial (PI-COM-*; ADR-0012, ADR-0024, ADR-0025, ADR-0027, RF-C11)
 * contra PostgreSQL real. El módulo se conecta al núcleo solo por sus puertos de extensión.
 */
import { ComparacionSchema } from '@pj/contracts';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as t from '../../infra/esquema';
import { crearCuenta, crearEstablecimiento, crearProducto, levantarEntorno, pedir, reportar, reporte, type Entorno } from '../../pruebas/entorno';
import { Test } from '@nestjs/testing';
import { Reloj } from '../../comun/reloj';
import { recalcularDecaimiento, WorkerModulo } from '../../worker';
import { ProyectorPrecioVigente } from '../precios';
import { SuscripcionesServicio } from '../suscripciones';

let e: Entorno;
let moderador: string;

beforeAll(async () => {
  e = await levantarEntorno();
  moderador = (await crearCuenta(e, { rol: 'moderador' })).token;
});
afterAll(async () => {
  await e?.cerrar();
});

let contador = 0;
async function escenario() {
  contador++;
  const { producto, presentaciones } = await crearProducto(e.db, `Aceite comercial ${contador}`, [
    { cantidad: 1, unidad: 'L' },
    { cantidad: 3, unidad: 'L' },
  ]);
  const est = await crearEstablecimiento(e.db, `Tienda comercial ${contador}`, 4.5339 + contador / 1000, -75.6811);
  return { producto, presentaciones, est };
}

async function reclamar(token: string, establecimientoId: string) {
  return pedir(e, 'POST', '/comercio/reclamos', { token, cuerpo: { establecimientoId, relacion: 'propietario', evidencia: 'RUT del negocio a mi nombre en esta dirección' } });
}

async function verificar(perfilId: string, accion: 'verificar' | 'rechazar' = 'verificar') {
  const [caso] = await e.db.select().from(t.casoModeracion).where(eq(t.casoModeracion.objetoId, perfilId));
  return pedir(e, 'POST', `/moderacion/casos/${caso!.id}/decision`, { token: moderador, cuerpo: { accion } });
}

async function comercioConPerfil() {
  const c = await crearCuenta(e, { rol: 'comercio' });
  const datos = await escenario();
  const r = await reclamar(c.token, datos.est.id);
  expect(r.status).toBe(201);
  expect((await verificar(r.cuerpo.perfilId)).status).toBe(201);
  return { ...c, ...datos, perfilId: r.cuerpo.perfilId as string };
}

async function comparar(consulta: string) {
  const r = await pedir(e, 'GET', `/comparaciones?${consulta}`);
  expect(r.status).toBe(200);
  return ComparacionSchema.parse(r.cuerpo);
}

async function pagarPlanComercio(token: string) {
  const conf = await pedir(e, 'GET', '/pagos/configuracion', { token });
  const tarjeta = await pedir(e, 'POST', '/pasarela-simulada/v1/tokens/cards', {
    cuerpo: { number: '4242424242424242', cvc: '123', exp_month: '12', exp_year: '30', card_holder: 'Comercio de Prueba' },
    encabezados: { authorization: 'Bearer pub_sim_demostracion' },
  });
  const aceptacion = { tokenAceptacion: conf.cuerpo.terminos.tokenAceptacion, tokenDatosPersonales: conf.cuerpo.terminos.tokenDatosPersonales };
  const r = await pedir(e, 'POST', '/suscripciones', {
    token,
    cuerpo: { plan: 'comercio', periodo: 'mensual', pago: { tipo: 'CARD', token: tarjeta.cuerpo.data.id, marca: 'VISA', ultimos4: '4242' }, aceptacion },
  });
  expect(r.cuerpo.estado).toBe('aprobado');
}

const promo = (presentacionId: string, cambios: Record<string, unknown> = {}) => ({
  tipo: 'descuento_porcentual',
  porcentaje: 20,
  presentacionId,
  inicio: e.reloj.ahora().toISOString(),
  fin: new Date(e.reloj.ahora().getTime() + 30 * 86_400_000).toISOString(),
  ...cambios,
});

describe('Reclamo y verificación (RF-C01, ADR-0027)', () => {
  it('PI-COM-01 una cuenta de comercio se registra, reclama y solo publica tras la verificación del moderador', async () => {
    const registro = await pedir(e, 'POST', '/auth/registro', {
      cuerpo: { correo: 'tienda-nueva@prueba.test', contrasena: 'contrasena-de-prueba-123', seudonimo: 'tienda_nueva', autorizaciones: { tratamientoDatos: true, versionPolitica: '1.0' }, tipoCuenta: 'comercio' },
    });
    expect(registro.status).toBe(201);
    const [u] = await e.db.select().from(t.usuario).where(eq(t.usuario.seudonimo, 'tienda_nueva'));
    expect(u!.rol).toBe('comercio');

    const c = await crearCuenta(e, { rol: 'comercio' });
    const { presentaciones, est } = await escenario();
    const r = await reclamar(c.token, est.id);
    expect(r.status).toBe(201);
    const [caso] = await e.db.select().from(t.casoModeracion).where(eq(t.casoModeracion.objetoId, r.cuerpo.perfilId));
    expect(caso).toMatchObject({ tipo: 'reclamo_comercio', prioridad: 2, estado: 'abierto' });
    const antes = await pedir(e, 'POST', `/comercio/perfiles/${r.cuerpo.perfilId}/precios`, { token: c.token, cuerpo: { presentacionId: presentaciones[0]!.id, valorCop: 9_000 } });
    expect(antes.status).toBe(403);
    await verificar(r.cuerpo.perfilId);
    const perfiles = await pedir(e, 'GET', '/comercio/perfiles', { token: c.token });
    expect(perfiles.cuerpo.items[0]).toMatchObject({ estado: 'verificado', soloLectura: false });
    // ADR-0027 y Ley 1581: la prueba declarada se elimina al resolver el reclamo (minimización).
    const [perfil] = await e.db.select().from(t.perfilComercio).where(eq(t.perfilComercio.id, r.cuerpo.perfilId));
    expect(perfil!.evidencia).toBe('[eliminada al resolver el reclamo]');
  });

  it('PI-COM-02 un establecimiento con un reclamo no puede reclamarlo otra cuenta; un reportante no puede reclamar', async () => {
    const { est } = await escenario();
    const a = await crearCuenta(e, { rol: 'comercio' });
    const b = await crearCuenta(e, { rol: 'comercio' });
    expect((await reclamar(a.token, est.id)).status).toBe(201);
    expect((await reclamar(b.token, est.id)).status).toBe(409);
    const reportante = await crearCuenta(e);
    expect((await reclamar(reportante.token, est.id)).status).toBe(403);
  });

  it('PI-COM-03 RF-C11 el plan Esencial permite un establecimiento; el plan Comercio, tres', async () => {
    const c = await comercioConPerfil();
    const otro = await escenario();
    expect((await reclamar(c.token, otro.est.id)).status).toBe(409);
    await pagarPlanComercio(c.token);
    expect((await reclamar(c.token, otro.est.id)).status).toBe(201);
  });
});

describe('Precios oficiales (RF-C02, RF-C04, ADR-0012)', () => {
  it('PI-COM-04 EC-02 el precio oficial aparece de inmediato en la comparación y supera a reportes anteriores distintos', async () => {
    const c = await comercioConPerfil();
    const pres = c.presentaciones[0]!;
    const autor1 = await crearCuenta(e, { aceptados: 20 });
    const autor2 = await crearCuenta(e, { aceptados: 20 });
    await reportar(e, autor1.token, reporte(pres.id, c.est.id, 8_500, new Date(e.reloj.ahora().getTime() - 3_600_000)));
    await reportar(e, autor2.token, reporte(pres.id, c.est.id, 8_500, new Date(e.reloj.ahora().getTime() - 3_000_000)));

    expect((await pedir(e, 'POST', `/comercio/perfiles/${c.perfilId}/precios`, { token: c.token, cuerpo: { presentacionId: pres.id, valorCop: 9_200 } })).status).toBe(204);
    const cmp = await comparar(`presentacion=${pres.id}`);
    expect(cmp.items[0]).toMatchObject({ valorCop: 9_200, origen: 'oficial', estado: 'vigente' });
    expect(cmp.items[0]!.explicacion).toContain('publicado por el comercio');

    // Cambiar el precio oficial reemplaza el anterior.
    await pedir(e, 'POST', `/comercio/perfiles/${c.perfilId}/precios`, { token: c.token, cuerpo: { presentacionId: pres.id, valorCop: 9_400 } });
    expect((await comparar(`presentacion=${pres.id}`)).items[0]!.valorCop).toBe(9_400);
    const lista = await pedir(e, 'GET', `/comercio/perfiles/${c.perfilId}/precios`, { token: c.token });
    expect(lista.cuerpo.items).toHaveLength(1);
  });

  it('PI-COM-09 ADR-0012 el recálculo por decaimiento del worker conserva el precio oficial', async () => {
    const c = await comercioConPerfil();
    const pres = c.presentaciones[0]!;
    const autor = await crearCuenta(e, { aceptados: 20 });
    await reportar(e, autor.token, reporte(pres.id, c.est.id, 8_500, new Date(e.reloj.ahora().getTime() - 3_600_000)));
    await pedir(e, 'POST', `/comercio/perfiles/${c.perfilId}/precios`, { token: c.token, cuerpo: { presentacionId: pres.id, valorCop: 9_200 } });

    // El worker es otro proceso: arma su propio contexto de Nest con los módulos que carga.
    const worker = await Test.createTestingModule({ imports: [WorkerModulo] }).overrideProvider(Reloj).useValue(e.reloj).compile();
    await worker.init();
    try {
      await recalcularDecaimiento(e.db, worker.get(ProyectorPrecioVigente), new Date(e.reloj.ahora().getTime() + 20 * 60_000));
    } finally {
      await worker.close();
    }
    const [fila] = await e.db.select().from(t.precioVigente).where(and(eq(t.precioVigente.presentacionId, pres.id), eq(t.precioVigente.establecimientoId, c.est.id)));
    expect(fila).toMatchObject({ valorCop: 9_200, origen: 'oficial' });
  });

  it('PI-COM-05 «sigue igual» renueva la vigencia y la carga CSV publica las líneas válidas e informa las inválidas', async () => {
    const c = await comercioConPerfil();
    const [p1, p2] = c.presentaciones;
    await e.db.update(t.presentacion).set({ gtin: `77012345${String(contador).padStart(5, '0')}` }).where(eq(t.presentacion.id, p2!.id));
    const [conGtin] = await e.db.select().from(t.presentacion).where(eq(t.presentacion.id, p2!.id));
    const csv = await pedir(e, 'POST', `/comercio/perfiles/${c.perfilId}/precios/csv`, {
      token: c.token,
      cuerpo: { contenido: `gtin;valor\n${p1!.id};9.100\n${conGtin!.gtin};24900\n0000000000000;5000\n${p1!.id};abc` },
    });
    expect(csv.cuerpo.publicados).toBe(2);
    expect(csv.cuerpo.errores.map((x: { linea: number }) => x.linea)).toEqual([4, 5]);

    e.reloj.avanzarDias(2);
    const r = await pedir(e, 'POST', `/comercio/perfiles/${c.perfilId}/precios/sigue-igual`, { token: c.token, cuerpo: {} });
    expect(r.cuerpo.confirmados).toBe(2);
    const [oficial] = await e.db
      .select()
      .from(t.precioOficial)
      .where(and(eq(t.precioOficial.perfilId, c.perfilId), eq(t.precioOficial.presentacionId, p1!.id), eq(t.precioOficial.estado, 'vigente')));
    expect(oficial!.confirmadoEn.getTime()).toBe(e.reloj.ahora().getTime());
    e.reloj.avanzarDias(-2);
  });
});

describe('Promociones (RF-C03, RF-C05, ADR-0025)', () => {
  it('PI-COM-06 valida las reglas y aplica el límite de promociones del plan', async () => {
    const c = await comercioConPerfil();
    const pres = c.presentaciones[0]!;
    const crear = (cuerpo: unknown) => pedir(e, 'POST', `/comercio/perfiles/${c.perfilId}/promociones`, { token: c.token, cuerpo });
    expect((await crear(promo(pres.id, { porcentaje: 95 }))).status).toBe(422);
    expect((await crear(promo(pres.id, { tipo: 'precio_especial', porcentaje: undefined, precioEspecialCop: 5_000 }))).status).toBe(422);
    for (let i = 0; i < 3; i++) expect((await crear(promo(pres.id))).status).toBe(201);
    expect((await crear(promo(pres.id))).status).toBe(409);
    const lista = await pedir(e, 'GET', `/comercio/perfiles/${c.perfilId}/promociones`, { token: c.token });
    expect(lista.cuerpo.items.map((p: { estado: string }) => p.estado)).toEqual(['activa', 'activa', 'activa']);
    expect((await pedir(e, 'POST', `/comercio/promociones/${lista.cuerpo.items[0].id}/retiro`, { token: c.token })).status).toBe(204);
  });

  it('PI-COM-07 EC-06 las promociones van en un bloque aparte y no cambian el orden, salvo los descuentos directos si el usuario lo pide', async () => {
    const c = await comercioConPerfil();
    const pres = c.presentaciones[0]!;
    const competidor = await crearEstablecimiento(e.db, `Competidor ${contador}`, 4.54, -75.68);
    const autor = await crearCuenta(e, { aceptados: 20 });
    await reportar(e, autor.token, reporte(pres.id, competidor.id, 9_000, e.reloj.ahora()));
    await pedir(e, 'POST', `/comercio/perfiles/${c.perfilId}/precios`, { token: c.token, cuerpo: { presentacionId: pres.id, valorCop: 10_000 } });

    const antes = await comparar(`presentacion=${pres.id}`);
    await pedir(e, 'POST', `/comercio/perfiles/${c.perfilId}/promociones`, { token: c.token, cuerpo: promo(pres.id, { tipo: 'pague_lleve', porcentaje: undefined, pague: 2, lleve: 3 }) });
    await pedir(e, 'POST', `/comercio/perfiles/${c.perfilId}/promociones`, { token: c.token, cuerpo: promo(pres.id, { porcentaje: 20 }) });

    const despues = await comparar(`presentacion=${pres.id}`);
    expect(despues.items.map((i) => i.establecimiento.id)).toEqual(antes.items.map((i) => i.establecimiento.id));
    expect(despues.items.every((i) => i.promocionAplicada === null)).toBe(true);
    expect(despues.promociones).toHaveLength(2);
    expect(despues.promociones.every((p) => p.etiqueta === 'Promoción publicada por el comercio')).toBe(true);
    expect(despues.promociones.find((p) => p.tipo === 'descuento_porcentual')).toMatchObject({ precioRegularCop: 10_000, precioConPromocionCop: 8_000 });

    const conDescuentos = await comparar(`presentacion=${pres.id}&descuentosDirectos=true`);
    expect(conDescuentos.criterio.descripcion).toContain('descuentos directos');
    expect(conDescuentos.items[0]).toMatchObject({ establecimiento: { id: c.est.id }, promocionAplicada: { valorConPromocionCop: 8_000, valorRegularCop: 10_000 } });
  });

  it('PI-COM-08 RN-C08 al vencer el plan, el establecimiento extra queda en solo lectura y las promociones extra se pausan', async () => {
    const c = await comercioConPerfil();
    await pagarPlanComercio(c.token);
    const otro = await escenario();
    const r = await reclamar(c.token, otro.est.id);
    await verificar(r.cuerpo.perfilId);
    const pres = c.presentaciones[0]!;
    const largo = { fin: new Date(e.reloj.ahora().getTime() + 59 * 86_400_000).toISOString() };
    for (let i = 0; i < 5; i++) {
      expect((await pedir(e, 'POST', `/comercio/perfiles/${c.perfilId}/promociones`, { token: c.token, cuerpo: promo(pres.id, largo) })).status).toBe(201);
    }
    expect((await comparar(`presentacion=${pres.id}`)).promociones).toHaveLength(5);

    e.reloj.avanzarDias(32);
    await e.app.get(SuscripcionesServicio).tareaPeriodica();
    const perfiles = await pedir(e, 'GET', '/comercio/perfiles', { token: c.token });
    expect(perfiles.cuerpo.items.map((p: { soloLectura: boolean }) => p.soloLectura)).toEqual([false, true]);
    const escritura = await pedir(e, 'POST', `/comercio/perfiles/${r.cuerpo.perfilId}/precios`, { token: c.token, cuerpo: { presentacionId: otro.presentaciones[0]!.id, valorCop: 5_000 } });
    expect(escritura.status).toBe(403);
    const lista = await pedir(e, 'GET', `/comercio/perfiles/${c.perfilId}/promociones`, { token: c.token });
    expect(lista.cuerpo.items.filter((p: { estado: string }) => p.estado === 'pausada')).toHaveLength(2);
    expect((await comparar(`presentacion=${pres.id}`)).promociones).toHaveLength(3);
    e.reloj.avanzarDias(-32);
  });
});
