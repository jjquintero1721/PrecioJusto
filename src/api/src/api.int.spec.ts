/**
 * Pruebas de integración (PI-*) y auditorías automatizadas (PA-*) contra PostgreSQL + PostGIS real.
 * Las respuestas se validan contra los esquemas del contrato (pruebas de contrato, ADR-0005).
 */
import { randomUUID } from 'node:crypto';
import { CatalogoCompletoSchema, ComparacionSchema, ProductoSchema, ResultadoReporteSchema } from '@pj/contracts';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as t from './infra/esquema';
import { ProyectorPrecioVigente } from './modulos/precios';
import { ConfianzaServicio } from './modulos/confianza';
import { recalcularDecaimiento } from './worker';
import {
  crearCategoria,
  crearCuenta,
  crearEstablecimiento,
  crearProducto,
  levantarEntorno,
  pedir,
  reportar,
  reporte,
  type Entorno,
} from './pruebas/entorno';

let e: Entorno;
const centro = { lat: 4.5339, lon: -75.6811 };

beforeAll(async () => {
  e = await levantarEntorno();
});
afterAll(async () => {
  await e?.cerrar();
});

async function filaVigente(presentacionId: string, establecimientoId: string) {
  const [f] = await e.db
    .select()
    .from(t.precioVigente)
    .where(and(eq(t.precioVigente.presentacionId, presentacionId), eq(t.precioVigente.establecimientoId, establecimientoId)));
  return f;
}

describe('Catálogo y establecimientos', () => {
  it('PI-CAT-03 el catálogo completo para uso sin conexión trae los productos activos con sus sinónimos', async () => {
    const { producto } = await crearProducto(e.db, 'Bocadillo veleño', [{ cantidad: 250, unidad: 'g' }]);
    await e.db.insert(t.sinonimo).values({ productoId: producto.id, texto: 'guayabita', textoNormalizado: 'guayabita' });
    const r = await pedir(e, 'GET', '/catalogo');
    expect(r.status).toBe(200);
    const catalogo = CatalogoCompletoSchema.parse(r.cuerpo);
    const item = catalogo.items.find((p) => p.id === producto.id);
    expect(item?.sinonimos).toEqual(['guayabita']);
    expect(item?.presentaciones).toHaveLength(1);
  });

  it('PI-CAT-01 la búsqueda tolera errores de escritura, encuentra sinónimos y cumple el contrato', async () => {
    const { producto } = await crearProducto(e.db, 'Panela redonda', [{ cantidad: 500, unidad: 'g' }]);
    await e.db.insert(t.sinonimo).values({ productoId: producto.id, texto: 'papelón', textoNormalizado: 'papelon' });
    const conError = await pedir(e, 'GET', '/productos?q=panella');
    expect(conError.status).toBe(200);
    expect(conError.cuerpo.items.map((p: { id: string }) => p.id)).toContain(producto.id);
    ProductoSchema.array().parse(conError.cuerpo.items);
    const sinonimo = await pedir(e, 'GET', '/productos?q=papelon');
    expect(sinonimo.cuerpo.items[0].id).toBe(producto.id);
  });

  it('PI-EST-01 un establecimiento a 40 m con nombre similar se advierte como duplicado (409) y se puede confirmar', async () => {
    const existente = await crearEstablecimiento(e.db, 'Tienda Don Hernando', centro.lat, centro.lon);
    const { token } = await crearCuenta(e);
    const propuesta = { nombre: 'tienda don hernando', tipo: 'tienda', ubicacion: { lat: centro.lat + 40 / 111_195, lon: centro.lon } };
    const r = await pedir(e, 'POST', '/establecimientos', { cuerpo: propuesta, token });
    expect(r.status).toBe(409);
    expect(r.cuerpo.candidatos[0].id).toBe(existente.id);
    const confirmado = await pedir(e, 'POST', '/establecimientos?confirmarNuevo=true', { cuerpo: propuesta, token });
    expect(confirmado.status).toBe(201);
    expect(confirmado.cuerpo.estado).toBe('pendiente');
  });
});

describe('Registro de precios y confianza', () => {
  it('PI-REP-01 un reporte anómalo nunca queda vigente y abre un caso de moderación', async () => {
    const { presentaciones } = await crearProducto(e.db, 'Aceite de prueba anomalía', [{ cantidad: 1, unidad: 'L' }]);
    const p = presentaciones[0]!;
    const tiendas = await Promise.all([0, 1, 2, 3, 4, 5].map((i) => crearEstablecimiento(e.db, `Tienda A${i}`, centro.lat + i * 0.001, centro.lon)));
    for (const [i, tienda] of tiendas.entries()) {
      const { token } = await crearCuenta(e);
      expect((await reportar(e, token, reporte(p.id, tienda.id, 9500 + i * 50, e.reloj.ahora()))).status).toBe(201);
    }
    const { token } = await crearCuenta(e);
    const r = await reportar(e, token, reporte(p.id, tiendas[0]!.id, 95000, e.reloj.ahora()));
    expect(r.status).toBe(201);
    ResultadoReporteSchema.parse(r.cuerpo);
    expect(r.cuerpo.anomalo).toBe(true);
    expect(r.cuerpo.estado).not.toBe('vigente');
    const fila = await filaVigente(p.id, tiendas[0]!.id);
    expect(fila?.valorCop).toBe(9500);
    const [caso] = await e.db.select().from(t.casoModeracion).where(eq(t.casoModeracion.objetoId, r.cuerpo.reporteId));
    expect(caso?.tipo).toBe('anomalia');
  });

  it('PI-REP-03 un cambio de +35 % frente al precio establecido del mismo establecimiento queda pendiente y no desplaza el publicado (ADR-0023)', async () => {
    const { presentaciones } = await crearProducto(e.db, 'Producto par establecido', [{ cantidad: 1, unidad: 'kg' }]);
    const p = presentaciones[0]!;
    const tienda = await crearEstablecimiento(e.db, 'Tienda par', centro.lat, centro.lon);
    for (let i = 0; i < 2; i++) await reportar(e, (await crearCuenta(e, { aceptados: 20 })).token, reporte(p.id, tienda.id, 8000, e.reloj.ahora()));
    const r = await reportar(e, (await crearCuenta(e, { aceptados: 20 })).token, reporte(p.id, tienda.id, 10_800, e.reloj.ahora()));
    expect(r.cuerpo.anomalo).toBe(true);
    expect(r.cuerpo.estado).toBe('pendiente');
    expect((await filaVigente(p.id, tienda.id))?.valorCop).toBe(8000);
  });

  it('PI-REP-02 la sincronización sin conexión es idempotente: reenviar con la misma clave no duplica', async () => {
    const { presentaciones } = await crearProducto(e.db, 'Producto idempotencia', [{ cantidad: 500, unidad: 'g' }]);
    const tienda = await crearEstablecimiento(e.db, 'Tienda idempotencia', centro.lat, centro.lon);
    const { token } = await crearCuenta(e);
    const clave = randomUUID();
    const cuerpo = reporte(presentaciones[0]!.id, tienda.id, 2100, e.reloj.ahora());
    const primero = await reportar(e, token, cuerpo, clave);
    const segundo = await reportar(e, token, cuerpo, clave);
    expect(primero.status).toBe(201);
    expect(segundo.status).toBe(200);
    expect(segundo.cuerpo.reporteId).toBe(primero.cuerpo.reporteId);
    const filas = await e.db.select().from(t.reportePrecio).where(eq(t.reportePrecio.claveIdempotencia, clave));
    expect(filas).toHaveLength(1);
  });

  it('PI-VOT-01 las confirmaciones de fuentes independientes vuelven vigente un precio; no se vota el propio ni dos veces', async () => {
    const { presentaciones } = await crearProducto(e.db, 'Producto votos', [{ cantidad: 1, unidad: 'kg' }]);
    const tienda = await crearEstablecimiento(e.db, 'Tienda votos', centro.lat, centro.lon);
    const autor = await crearCuenta(e);
    const r = await reportar(e, autor.token, reporte(presentaciones[0]!.id, tienda.id, 4100, e.reloj.ahora()));
    expect(r.cuerpo.estado).toBe('advertencia');
    expect((await pedir(e, 'POST', `/reportes/${r.cuerpo.reporteId}/votos`, { cuerpo: { tipo: 'confirma' }, token: autor.token })).status).toBe(422);
    let ultimo;
    for (let i = 0; i < 3; i++) {
      const votante = await crearCuenta(e);
      ultimo = await pedir(e, 'POST', `/reportes/${r.cuerpo.reporteId}/votos`, { cuerpo: { tipo: 'confirma', cercaniaVerificada: true }, token: votante.token });
      expect(ultimo.status).toBe(201);
      if (i === 0) expect((await pedir(e, 'POST', `/reportes/${r.cuerpo.reporteId}/votos`, { cuerpo: { tipo: 'confirma' }, token: votante.token })).status).toBe(409);
    }
    expect(ultimo?.cuerpo.estado).toBe('vigente');
  });

  it('PI-LIM-01 se rechazan con 429 los excesos de aportes (20 en 10 min; mismo par en 24 h)', async () => {
    const { presentaciones } = await crearProducto(e.db, 'Producto límites', [{ cantidad: 1, unidad: 'kg' }]);
    const { token } = await crearCuenta(e);
    const tiendas = await Promise.all(Array.from({ length: 21 }, (_, i) => crearEstablecimiento(e.db, `Tienda L${i}`, centro.lat, centro.lon + i * 0.0005)));
    const p = presentaciones[0]!.id;
    expect((await reportar(e, token, reporte(p, tiendas[0]!.id, 4000, e.reloj.ahora()))).status).toBe(201);
    expect((await reportar(e, token, reporte(p, tiendas[0]!.id, 4000, e.reloj.ahora()))).status).toBe(429);
    for (let i = 1; i < 20; i++) expect((await reportar(e, token, reporte(p, tiendas[i]!.id, 4000, e.reloj.ahora()))).status).toBe(201);
    const exceso = await reportar(e, token, reporte(p, tiendas[20]!.id, 4000, e.reloj.ahora()));
    expect(exceso.status).toBe(429);
    expect(exceso.encabezados['content-type']).toContain('application/problem+json');
  });
});

describe('Comparación y cercanía', () => {
  it('PI-CER-01 cercanos filtra por radio, ordena por el criterio declarado y la consulta usa el índice GiST', async () => {
    const { producto, presentaciones } = await crearProducto(e.db, 'Producto cercanía', [{ cantidad: 500, unidad: 'g' }, { cantidad: 1, unidad: 'kg' }]);
    const cerca = await crearEstablecimiento(e.db, 'Tienda cerca', centro.lat + 0.002, centro.lon);
    const media = await crearEstablecimiento(e.db, 'Tienda media', centro.lat + 0.01, centro.lon);
    const lejos = await crearEstablecimiento(e.db, 'Tienda lejos', centro.lat + 0.05, centro.lon);
    const valores: Array<[typeof cerca, number, number]> = [[cerca, 0, 2300], [media, 1, 4000], [lejos, 0, 1500]];
    for (const [tienda, ip, valor] of valores) {
      for (let i = 0; i < 3; i++) await reportar(e, (await crearCuenta(e, { aceptados: 20 })).token, reporte(presentaciones[ip]!.id, tienda.id, valor, e.reloj.ahora()));
    }
    const r = await pedir(e, 'GET', `/comparaciones/cercanos?producto=${producto.id}&lat=${centro.lat}&lon=${centro.lon}&radio=2000`);
    expect(r.status).toBe(200);
    ComparacionSchema.parse(r.cuerpo);
    expect(r.cuerpo.items.map((i: { establecimiento: { nombre: string } }) => i.establecimiento.nombre)).toEqual(['Tienda media', 'Tienda cerca']);
    expect(r.cuerpo.criterio.descripcion).toBe('Precio por kg, de menor a mayor');
    const porDistancia = await pedir(e, 'GET', `/comparaciones/cercanos?producto=${producto.id}&lat=${centro.lat}&lon=${centro.lon}&radio=2000&orden=distancia`);
    expect(porDistancia.cuerpo.items[0].establecimiento.nombre).toBe('Tienda cerca');
    expect(r.encabezados['cache-control']).toBe('public, max-age=30');

    const plan = await e.db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL enable_seqscan = off`);
      return tx.execute(sql`EXPLAIN SELECT 1 FROM precio_vigente WHERE ST_DWithin(ubicacion, ST_SetSRID(ST_MakePoint(-75.68, 4.53), 4326)::geography, 2000)`);
    });
    expect(JSON.stringify(plan.rows)).toContain('pv_ubicacion');
  });

  it('PI-CMP-01 la proyección coincide con su reconstrucción completa', async () => {
    const proyector = e.app.get(ProyectorPrecioVigente);
    const filas = await e.db.select().from(t.precioVigente);
    expect(filas.length).toBeGreaterThan(0);
    for (const f of filas) {
      const r = await e.db.transaction((tx) => proyector.recalcular(tx, f.presentacionId, f.establecimientoId, e.reloj.ahora()));
      expect(r?.valorCop).toBe(f.valorCop);
      expect(r?.estado).toBe(f.estado);
    }
  });

  it('PI-TAR-01 el decaimiento temporal deja de mostrar como vigente un precio fresco tras su vida máxima', async () => {
    const { presentaciones } = await crearProducto(e.db, 'Tomate decaimiento', [{ cantidad: 1, unidad: 'kg' }], 'fresco');
    const tienda = await crearEstablecimiento(e.db, 'Fruver decaimiento', centro.lat, centro.lon);
    for (let i = 0; i < 3; i++) await reportar(e, (await crearCuenta(e, { aceptados: 20 })).token, reporte(presentaciones[0]!.id, tienda.id, 5200, e.reloj.ahora()));
    expect((await filaVigente(presentaciones[0]!.id, tienda.id))?.estado).toBe('vigente');
    e.reloj.avanzarDias(8);
    await recalcularDecaimiento(e.db, e.app.get(ProyectorPrecioVigente), e.reloj.ahora());
    expect((await filaVigente(presentaciones[0]!.id, tienda.id))?.estado).toBe('no_vigente');
    e.reloj.avanzarDias(-8);
  });
});

describe('Independencia de fuentes (RN-08)', () => {
  it('PI-GRP-01 tres cuentas creadas desde la misma red en la misma hora cuentan como una sola fuente', async () => {
    const { presentaciones } = await crearProducto(e.db, 'Producto Sybil', [{ cantidad: 1, unidad: 'kg' }]);
    const tienda = await crearEstablecimiento(e.db, 'Tienda Sybil', centro.lat, centro.lon);
    const creadaEn = new Date(e.reloj.ahora().getTime() - 10 * 86_400_000);
    const cuentas = [];
    for (let i = 0; i < 3; i++) cuentas.push(await crearCuenta(e, { redPrefijo: 'red-sybil', creadaEn: new Date(creadaEn.getTime() + i * 60_000) }));
    for (const c of cuentas) await reportar(e, c.token, reporte(presentaciones[0]!.id, tienda.id, 3000, e.reloj.ahora()));
    expect((await filaVigente(presentaciones[0]!.id, tienda.id))?.fuentes).toBe(3);
    const confianza = e.app.get(ConfianzaServicio);
    const pares = await confianza.detectarGruposNoIndependientes();
    const proyector = e.app.get(ProyectorPrecioVigente);
    for (const p of pares) await e.db.transaction((tx) => proyector.recalcular(tx, p.presentacionId, p.establecimientoId, e.reloj.ahora()));
    const f = await filaVigente(presentaciones[0]!.id, tienda.id);
    expect(f?.fuentes).toBe(1);
    expect(f?.estado).not.toBe('vigente');
  });
});

describe('Identidad, roles y moderación', () => {
  it('PI-AUT-01 sin token 401; una cuenta de comercio no puede reportar (403); el registro exige autorización de datos', async () => {
    expect((await pedir(e, 'POST', '/reportes', { cuerpo: {} })).status).toBe(401);
    const comercio = await crearCuenta(e, { rol: 'comercio' });
    expect((await reportar(e, comercio.token, {})).status).toBe(403);
    const sinAutorizacion = await pedir(e, 'POST', '/auth/registro', {
      cuerpo: { correo: 'x@prueba.test', contrasena: '1234567890', seudonimo: 'sin_aut', autorizaciones: { tratamientoDatos: false, versionPolitica: '1.0' } },
    });
    expect(sinAutorizacion.status).toBe(400);
    const registro = await pedir(e, 'POST', '/auth/registro', {
      cuerpo: { correo: 'nuevo@prueba.test', contrasena: '1234567890', seudonimo: 'nuevo_1', autorizaciones: { tratamientoDatos: true, versionPolitica: '1.0' } },
    });
    expect(registro.status).toBe(201);
    const sesion = await pedir(e, 'POST', '/auth/sesion', { cuerpo: { correo: 'nuevo@prueba.test', contrasena: '1234567890' } });
    expect(sesion.status).toBe(200);
    expect(String(sesion.encabezados['set-cookie'])).toContain('HttpOnly');
    expect((await pedir(e, 'POST', '/auth/sesion', { cuerpo: { correo: 'nuevo@prueba.test', contrasena: 'incorrecta' } })).status).toBe(401);
  });

  it('PI-AUT-02 el titular consulta sus datos (correo descifrado) y puede suprimir su cuenta; sus precios se conservan sin vínculo', async () => {
    const c = await crearCuenta(e);
    const { presentaciones } = await crearProducto(e.db, 'Producto supresión', [{ cantidad: 1, unidad: 'kg' }]);
    const tienda = await crearEstablecimiento(e.db, 'Tienda supresión', centro.lat, centro.lon);
    const r = await reportar(e, c.token, reporte(presentaciones[0]!.id, tienda.id, 1000, e.reloj.ahora()));
    const datos = await pedir(e, 'GET', '/me/datos', { token: c.token });
    expect(datos.cuerpo.correo).toBe(c.correo);
    const [fila] = await e.db.select().from(t.usuario).where(eq(t.usuario.id, c.id));
    expect(fila?.correoCifrado).not.toContain(c.correo);
    expect((await pedir(e, 'DELETE', '/me/datos', { token: c.token })).status).toBe(204);
    const [rep] = await e.db.select().from(t.reportePrecio).where(eq(t.reportePrecio.id, r.cuerpo.reporteId));
    expect(rep?.usuarioId).toBeNull();
  });

  it('PI-MOD-01 solo un moderador decide; ocultar y restaurar quedan auditados y se reflejan de inmediato', async () => {
    const { producto, presentaciones } = await crearProducto(e.db, 'Producto moderación', [{ cantidad: 1, unidad: 'kg' }]);
    const tienda = await crearEstablecimiento(e.db, 'Tienda moderación', centro.lat, centro.lon);
    const autor = await crearCuenta(e, { aceptados: 20 });
    const r = await reportar(e, autor.token, reporte(presentaciones[0]!.id, tienda.id, 6000, e.reloj.ahora(), { conFoto: true }));
    const comparar = () => pedir(e, 'GET', `/comparaciones?producto=${producto.id}`);
    expect((await comparar()).cuerpo.items).toHaveLength(1);
    const denuncia = await pedir(e, 'POST', '/denuncias', { cuerpo: { tipoObjeto: 'reporte', objetoId: r.cuerpo.reporteId, motivo: 'valor_erroneo' } });
    expect(denuncia.status).toBe(202);
    const reportante = await crearCuenta(e);
    expect((await pedir(e, 'POST', `/moderacion/casos/${denuncia.cuerpo.casoId}/decision`, { cuerpo: { accion: 'ocultar' }, token: reportante.token })).status).toBe(403);
    const moderador = await crearCuenta(e, { rol: 'moderador' });
    const casos = await pedir(e, 'GET', '/moderacion/casos', { token: moderador.token });
    expect(casos.cuerpo.items.some((c: { id: string }) => c.id === denuncia.cuerpo.casoId)).toBe(true);
    expect((await pedir(e, 'POST', `/moderacion/casos/${denuncia.cuerpo.casoId}/decision`, { cuerpo: { accion: 'ocultar' }, token: moderador.token })).status).toBe(201);
    expect((await comparar()).cuerpo.items).toHaveLength(0);
    const auditorias = await e.db.select().from(t.auditoria).where(eq(t.auditoria.objetoId, r.cuerpo.reporteId));
    expect(auditorias.map((a) => a.accion)).toEqual(['ocultar']);
  });

  it('PI-COR-01 una solicitud de corrección de un comercio sin cuenta marca el precio «en revisión» y abre un caso prioritario', async () => {
    const { producto, presentaciones } = await crearProducto(e.db, 'Producto corrección', [{ cantidad: 1, unidad: 'kg' }]);
    const tienda = await crearEstablecimiento(e.db, 'Tienda corrección', centro.lat, centro.lon);
    const r = await reportar(e, (await crearCuenta(e, { aceptados: 20 })).token, reporte(presentaciones[0]!.id, tienda.id, 7000, e.reloj.ahora()));
    const c = await pedir(e, 'POST', '/correcciones', { cuerpo: { establecimientoId: tienda.id, reporteId: r.cuerpo.reporteId, descripcion: 'Ese precio no es el nuestro', contacto: 'tienda@ejemplo.test' } });
    expect(c.status).toBe(202);
    const [caso] = await e.db.select().from(t.casoModeracion).where(eq(t.casoModeracion.id, c.cuerpo.casoId));
    expect(caso?.prioridad).toBe(1);
    const comparacion = await pedir(e, 'GET', `/comparaciones?producto=${producto.id}`);
    expect(comparacion.cuerpo.items[0].explicacion).toContain('en revisión');
  });

  it('PI-MOD-04 altas propuestas: el moderador aprueba, rechaza o fusiona una tienda y rechaza un producto (RF-09, RF-11, RF-14)', async () => {
    const moderador = (await crearCuenta(e, { rol: 'moderador' })).token;
    const reportante = (await crearCuenta(e, { aceptados: 20 })).token;
    const proponer = (nombre: string, lat: number, confirmar = false) =>
      pedir(e, 'POST', `/establecimientos${confirmar ? '?confirmarNuevo=true' : ''}`, { token: reportante, cuerpo: { nombre, tipo: 'tienda', ubicacion: { lat, lon: -75.70 } } });
    const casoDe = async (objetoId: string) => {
      const casos = await pedir(e, 'GET', '/moderacion/casos', { token: moderador });
      return (casos.cuerpo.items as Array<{ id: string; objeto_id: string; establecimiento_nombre: string | null; producto_nombre: string | null }>).find((c) => c.objeto_id === objetoId)!;
    };
    const enDirectorio = async (id: string) => ((await pedir(e, 'GET', '/establecimientos?limite=200')).cuerpo.items as Array<{ id: string }>).some((x) => x.id === id);

    const buena = (await proponer('Tienda Nueva Aprobada', 4.6001)).cuerpo;
    const caso = await casoDe(buena.id);
    expect(caso.establecimiento_nombre).toBe('Tienda Nueva Aprobada');
    expect((await pedir(e, 'POST', `/moderacion/casos/${caso.id}/decision`, { token: moderador, cuerpo: { accion: 'descartar' } })).status).toBe(201);
    expect((await pedir(e, 'GET', `/establecimientos/${buena.id}`)).cuerpo.estado).toBe('activo');

    const mala = (await proponer('Tienda Inventada', 4.6101)).cuerpo;
    expect((await pedir(e, 'POST', `/moderacion/casos/${(await casoDe(mala.id)).id}/decision`, { token: moderador, cuerpo: { accion: 'rechazar' } })).status).toBe(201);
    expect(await enDirectorio(mala.id)).toBe(false);

    const duplicada = (await proponer('Tienda Nueva Aprobada 2', 4.6001, true)).cuerpo;
    const fusion = await pedir(e, 'POST', `/moderacion/casos/${(await casoDe(duplicada.id)).id}/decision`, { token: moderador, cuerpo: { accion: 'fusionar', destinoId: buena.id } });
    expect(fusion.status).toBe(201);
    expect(await enDirectorio(duplicada.id)).toBe(false);

    const categoria = await crearCategoria(e.db);
    const producto = (await pedir(e, 'POST', '/productos/propuestas', { token: reportante, cuerpo: { nombre: 'Producto Inventado Xyz', categoriaId: categoria.id, cantidad: 1, unidad: 'kg' } })).cuerpo;
    const casoProducto = await casoDe(producto.id);
    expect(casoProducto.producto_nombre).toBe('Producto Inventado Xyz');
    await pedir(e, 'POST', `/moderacion/casos/${casoProducto.id}/decision`, { token: moderador, cuerpo: { accion: 'rechazar' } });
    expect((await pedir(e, 'GET', '/productos?q=inventado xyz')).cuerpo.items).toEqual([]);
  });

  it('PI-AUT-05 derechos del titular: rectificar seudónimo y correo sin repetir otros, y revocar comunicaciones (RF-19)', async () => {
    const a = await crearCuenta(e, {});
    const b = await crearCuenta(e, {});
    const nuevo = `renombrado_${randomUUID().slice(0, 6)}`;
    const r = await pedir(e, 'POST', '/me/datos/rectificacion', { token: a.token, cuerpo: { seudonimo: nuevo, correo: `${nuevo}@ejemplo.test` } });
    expect(r.status).toBe(200);
    expect(r.cuerpo).toEqual({ seudonimo: nuevo, correo: `${nuevo}@ejemplo.test` });
    const repetido = await pedir(e, 'POST', '/me/datos/rectificacion', { token: b.token, cuerpo: { seudonimo: nuevo } });
    expect(repetido.status).toBe(409);
    expect((await pedir(e, 'POST', '/me/datos/rectificacion', { token: a.token, cuerpo: {} })).status).toBe(400);

    expect((await pedir(e, 'POST', '/me/autorizaciones/comunicaciones', { token: a.token, cuerpo: { otorgar: true } })).status).toBe(204);
    expect((await pedir(e, 'POST', '/me/autorizaciones/comunicaciones', { token: a.token, cuerpo: { otorgar: false } })).status).toBe(204);
    const datos = (await pedir(e, 'GET', '/me/datos', { token: a.token })).cuerpo as { autorizaciones: Array<{ finalidad: string; revocadoEn: string | null }> };
    expect(datos.autorizaciones.filter((x) => x.finalidad === 'comunicaciones').every((x) => x.revocadoEn !== null)).toBe(true);
  });
});

describe('Auditoría de privacidad (EC-09)', () => {
  it('PA-PRV-01 tras consultas con ubicación no hay coordenadas de usuarios en la base ni en la bitácora', async () => {
    const lat = '4.53917';
    const lon = '-75.68261';
    const { producto } = await crearProducto(e.db, 'Producto privacidad', [{ cantidad: 1, unidad: 'kg' }]);
    await pedir(e, 'GET', `/comparaciones/cercanos?producto=${producto.id}&lat=${lat}&lon=${lon}&radio=1500`);
    await pedir(e, 'GET', `/establecimientos?lat=${lat}&lon=${lon}`);
    expect(e.bitacora.join('\n')).not.toMatch(/lat=|lon=|4\.539|75\.682/);
    const columnas = await e.db.execute<{ table_name: string; column_name: string }>(sql`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND data_type IN ('text', 'jsonb', 'character varying', 'double precision')
        AND table_name NOT IN ('spatial_ref_sys', 'geography_columns', 'geometry_columns')`);
    const permitidas = new Set(['establecimiento.lat', 'establecimiento.lon', 'precio_vigente.lat', 'precio_vigente.lon']);
    for (const c of columnas.rows) {
      if (permitidas.has(`${c.table_name}.${c.column_name}`)) continue;
      const r = await e.db.execute(sql.raw(`SELECT count(*)::int AS n FROM "${c.table_name}" WHERE "${c.column_name}"::text LIKE '%4.539%' OR "${c.column_name}"::text LIKE '%75.682%'`));
      expect((r.rows[0] as { n: number }).n, `${c.table_name}.${c.column_name}`).toBe(0);
    }
    const tablasConUbicacion = columnas.rows.filter((c) => /lat|lon|ubicacion|coorden/i.test(c.column_name)).map((c) => `${c.table_name}.${c.column_name}`);
    expect(tablasConUbicacion.every((c) => permitidas.has(c))).toBe(true);
  });
});
