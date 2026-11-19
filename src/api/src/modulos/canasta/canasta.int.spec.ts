/**
 * Pruebas de integración de la canasta comparada (PI-CAN-*; anexo 1, A1; ADR-0033 y ADR-0034) contra PostgreSQL real.
 */
import { randomUUID } from 'node:crypto';
import { CanastaComparadaSchema } from '@pj/contracts';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearCuenta, crearEstablecimiento, crearProducto, levantarEntorno, pedir, reportar, reporte, type Entorno } from '../../pruebas/entorno';

let e: Entorno;

beforeAll(async () => {
  e = await levantarEntorno();
});
afterAll(async () => {
  await e?.cerrar();
});

/** Tres reportes coincidentes de cuentas establecidas dejan el precio vigente. */
async function publicar(presentacionId: string, establecimientoId: string, valor: number) {
  for (let i = 0; i < 3; i++) {
    const { token } = await crearCuenta(e, { aceptados: 20 });
    const r = await reportar(e, token, reporte(presentacionId, establecimientoId, valor, e.reloj.ahora()));
    expect(r.status).toBe(201);
  }
}

async function contarFilas(): Promise<number> {
  const r = await e.db.execute<{ n: number }>(sql`
    SELECT (SELECT count(*) FROM reporte_precio) + (SELECT count(*) FROM precio_vigente) + (SELECT count(*) FROM voto_precio)
         + (SELECT count(*) FROM usuario) AS n`);
  return Number(r.rows[0]!.n);
}

describe('Canasta comparada (A1)', () => {
  it('PI-CAN-01 totaliza por establecimiento con precio por unidad, señala faltantes sin sumarlos y no guarda nada', async () => {
    const arroz = await crearProducto(e.db, 'Arroz canasta', [{ cantidad: 500, unidad: 'g' }, { cantidad: 5, unidad: 'kg' }]);
    const aceite = await crearProducto(e.db, 'Aceite canasta', [{ cantidad: 1, unidad: 'L' }]);
    const completa = await crearEstablecimiento(e.db, 'Tienda completa', 4.5339, -75.6811);
    const incompleta = await crearEstablecimiento(e.db, 'Tienda incompleta', 4.5349, -75.6811);
    await publicar(arroz.presentaciones[0]!.id, completa.id, 2300); // 4 600 por kg
    await publicar(arroz.presentaciones[1]!.id, completa.id, 19_500); // 3 900 por kg: la mejor presentación
    await publicar(aceite.presentaciones[0]!.id, completa.id, 9800);
    await publicar(arroz.presentaciones[0]!.id, incompleta.id, 1750); // 3 500 por kg; sin aceite

    const antes = await contarFilas();
    const cuerpo = { items: [{ producto: arroz.producto.id, cantidad: 2 }, { producto: aceite.producto.id, cantidad: 1 }] };
    const r = await pedir(e, 'POST', '/canastas/comparacion', { cuerpo });
    expect(r.status).toBe(200);
    const canasta = CanastaComparadaSchema.parse(r.cuerpo);

    const a = canasta.resultados.find((x) => x.establecimiento.id === completa.id)!;
    expect(a.disponibles).toBe(2);
    expect(a.faltantes).toEqual([]);
    expect(a.lineas.find((l) => l.productoId === arroz.producto.id)!.presentacion.id).toBe(arroz.presentaciones[1]!.id);
    expect(a.totalCop).toBe(2 * 3900 + 9800);

    const b = canasta.resultados.find((x) => x.establecimiento.id === incompleta.id)!;
    expect(b.faltantes).toEqual([aceite.producto.id]);
    expect(b.totalCop).toBe(2 * 3500);

    // Criterio predeterminado declarado: más productos disponibles primero.
    expect(canasta.criterio.descripcion).toBe('Más productos disponibles primero; a igual cantidad, menor total');
    expect(canasta.resultados[0]!.establecimiento.id).toBe(completa.id);
    const porTotal = CanastaComparadaSchema.parse((await pedir(e, 'POST', '/canastas/comparacion', { cuerpo: { ...cuerpo, orden: 'total' } })).cuerpo);
    expect(porTotal.resultados[0]!.establecimiento.id).toBe(incompleta.id);

    expect(canasta.productos).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ nombre: 'Arroz canasta', unidadBase: 'kg', cantidad: 2 }),
        expect.objectContaining({ nombre: 'Aceite canasta', unidadBase: 'L', cantidad: 1 }),
      ]),
    );
    // ADR-0033: la canasta no deja ningún registro en la base de datos.
    expect(await contarFilas()).toBe(antes);
  });

  it('PI-CAN-02 valida la canasta: máximo 20 productos distintos y cantidades positivas', async () => {
    const veintiuno = Array.from({ length: 21 }, () => ({ producto: randomUUID(), cantidad: 1 }));
    expect((await pedir(e, 'POST', '/canastas/comparacion', { cuerpo: { items: veintiuno } })).status).toBe(400);
    const id = randomUUID();
    const repetido = [{ producto: id, cantidad: 1 }, { producto: id, cantidad: 2 }];
    expect((await pedir(e, 'POST', '/canastas/comparacion', { cuerpo: { items: repetido } })).status).toBe(400);
    expect((await pedir(e, 'POST', '/canastas/comparacion', { cuerpo: { items: [{ producto: id, cantidad: 0 }] } })).status).toBe(400);
    expect((await pedir(e, 'POST', '/canastas/comparacion', { cuerpo: { items: [] } })).status).toBe(400);
    const sinPrecios = await pedir(e, 'POST', '/canastas/comparacion', { cuerpo: { items: [{ producto: id, cantidad: 1 }] } });
    expect(sinPrecios.status).toBe(200);
    expect(sinPrecios.cuerpo.resultados).toEqual([]);
  });

  it('PI-CAN-03 el resultado no depende del orden en que se agregaron los productos', async () => {
    const leche = await crearProducto(e.db, 'Leche canasta', [{ cantidad: 1, unidad: 'L' }]);
    const pan = await crearProducto(e.db, 'Pan canasta', [{ cantidad: 1, unidad: 'und' }]);
    const tienda = await crearEstablecimiento(e.db, 'Tienda leche', 4.5359, -75.6811);
    await publicar(leche.presentaciones[0]!.id, tienda.id, 4200);
    await publicar(pan.presentaciones[0]!.id, tienda.id, 600);
    const items = [{ producto: leche.producto.id, cantidad: 3 }, { producto: pan.producto.id, cantidad: 10 }];
    const r1 = CanastaComparadaSchema.parse((await pedir(e, 'POST', '/canastas/comparacion', { cuerpo: { items } })).cuerpo);
    const r2 = CanastaComparadaSchema.parse((await pedir(e, 'POST', '/canastas/comparacion', { cuerpo: { items: [...items].reverse() } })).cuerpo);
    expect(r1.resultados).toEqual(r2.resultados);
    expect(r1.resultados[0]!.totalCop).toBe(3 * 4200 + 10 * 600);
  });
});
