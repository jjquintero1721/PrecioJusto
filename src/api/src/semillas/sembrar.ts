/**
 * Carga los datos semilla (ADR-0015): catálogo, establecimientos ficticios en barrios reales de Armenia,
 * cuentas de demostración, referencia mayorista real de SIPSA y reportes sintéticos reproducibles
 * (semilla fija), todos con origen «sintetico». Al final calcula la proyección `precio_vigente`.
 * Uso: node dist/semillas/sembrar.js [--reiniciar]
 */
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  cantidadEnUnidadBase,
  detectarAnomalia,
  estadisticaRobusta,
  normalizarNombre,
  pesoReputacion,
  precioPorUnidad,
  type Unidad,
} from '@pj/domain';
import { sql } from 'drizzle-orm';
import { cargarConfig } from '../comun/config';
import { Cifrador, hashContrasena, huella } from '../comun/cripto';
import { crearDb, crearPool, migrar, type Db } from '../infra/db';
import * as t from '../infra/esquema';
import { InfraModulo } from '../infra/infra.modulo';
import { ComercialModulo } from '../modulos/comercial';
import { PreciosModulo, ProyectorPrecioVigente } from '../modulos/precios';
import { BARRIOS, CATEGORIAS, ESTABLECIMIENTOS, PRODUCTOS } from './catalogo';

/** Generador pseudoaleatorio reproducible (mulberry32). */
export function generador(semilla: number) {
  let a = semilla >>> 0;
  const siguiente = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4_294_967_296;
  };
  return {
    siguiente,
    entre: (min: number, max: number) => min + (max - min) * siguiente(),
    entero: (min: number, max: number) => Math.floor(min + (max - min + 1) * siguiente()),
    normal: (desv: number) => desv * Math.sqrt(-2 * Math.log(1 - siguiente())) * Math.cos(2 * Math.PI * siguiente()),
    elegir: <T>(xs: readonly T[]) => xs[Math.floor(siguiente() * xs.length)]!,
  };
}

const FACTOR_PERFIL = { super: 1, descuento: 0.9, mini: 1.04, tienda: 1.09, plaza: 0.86 } as const;
const COBERTURA = { super: 0.85, descuento: 0.7, mini: 0.55, tienda: 0.4, plaza: 0.9 } as const;
const redondear50 = (x: number) => Math.max(50, Math.round(x / 50) * 50);

function descripcion(nombre: string, p: { cantidad: number; unidad: Unidad; empaque?: number }): string {
  const u = p.unidad === 'lb_co' ? 'libra (500 g)' : p.unidad === 'und' ? 'und' : p.unidad;
  const contenido = p.unidad === 'lb_co' && p.cantidad === 1 ? 'libra (500 g)' : `${p.cantidad} ${u}`;
  return p.empaque && p.empaque > 1 ? `${nombre} ${p.empaque} × ${contenido}` : `${nombre} ${contenido}`;
}

// El módulo comercial registra el precio oficial como evidencia al recalcular la proyección (ADR-0024).
@Module({ imports: [InfraModulo, PreciosModulo, ComercialModulo] })
class SemillasModulo {}

export async function sembrar(db: Db, opciones: { ahora: Date; contrasenaDemo: string; claveCifrado: string; semilla?: number }) {
  const azar = generador(opciones.semilla ?? 20261021);
  const cifrador = new Cifrador(opciones.claveCifrado);
  const { ahora } = opciones;
  const dias = (d: number) => new Date(ahora.getTime() - d * 86_400_000);

  // Categorías, productos, sinónimos y presentaciones.
  const categorias = await db.insert(t.categoria).values(CATEGORIAS).returning();
  const idCategoria = new Map(categorias.map((c) => [c.nombre, c]));
  const presentaciones: Array<{ id: string; productoId: string; producto: (typeof PRODUCTOS)[number]; cantidad: number; unidad: Unidad; empaque: number; precioBase: number; fresco: boolean; categoriaId: string }> = [];
  const productoPorSipsa = new Map<string, string>();
  for (const p of PRODUCTOS) {
    const cat = idCategoria.get(p.categoria)!;
    const [prod] = await db.insert(t.producto).values({ categoriaId: cat.id, nombre: p.nombre, nombreNormalizado: normalizarNombre(p.nombre), estado: 'activo' }).returning();
    if (p.sipsa) productoPorSipsa.set(normalizarNombre(p.sipsa), prod!.id);
    for (const s of p.sinonimos ?? []) await db.insert(t.sinonimo).values({ productoId: prod!.id, texto: s, textoNormalizado: normalizarNombre(s) });
    for (const pr of p.presentaciones) {
      const empaque = pr.empaque ?? 1;
      const [fila] = await db
        .insert(t.presentacion)
        .values({ productoId: prod!.id, cantidad: pr.cantidad, unidad: pr.unidad, unidadesPorEmpaque: empaque, descripcion: descripcion(p.nombre, { ...pr, empaque }) })
        .returning();
      const precioBase = p.base * cantidadEnUnidadBase(pr.cantidad, pr.unidad) * empaque * (pr.descuentoVolumen ?? 1);
      presentaciones.push({ id: fila!.id, productoId: prod!.id, producto: p, cantidad: pr.cantidad, unidad: pr.unidad, empaque, precioBase, fresco: cat.tipoVigencia === 'fresco', categoriaId: cat.id });
    }
  }

  // Establecimientos ficticios con ubicación cerca del centro de su barrio.
  const establecimientos = [];
  for (const e of ESTABLECIMIENTOS) {
    const b = BARRIOS.find((x) => x.nombre === e.barrio)!;
    const [fila] = await db
      .insert(t.establecimiento)
      .values({ nombre: e.nombre, nombreNormalizado: normalizarNombre(e.nombre), tipo: e.tipo, barrio: e.barrio, lat: b.lat + azar.entre(-0.004, 0.004), lon: b.lon + azar.entre(-0.004, 0.004), estado: 'activo' })
      .returning();
    establecimientos.push({ ...fila!, perfil: e.perfil });
  }

  // Cuentas: tres de demostración y 60 reportantes sintéticos con historial variado.
  const hashDemo = await hashContrasena(opciones.contrasenaDemo);
  const cuentas: Array<{ id: string; peso: number }> = [];
  const nuevaCuenta = async (seudonimo: string, correo: string, rol: string, diasAntiguedad: number, aceptados: number, rechazados: number) => {
    const creadoEn = dias(diasAntiguedad);
    const [u] = await db
      .insert(t.usuario)
      .values({ seudonimo, correoHash: huella(correo), correoCifrado: cifrador.cifrar(correo), contrasenaHash: hashDemo, rol, verificado: true, creadoEn, redPrefijo: huella(`10.${azar.entero(0, 255)}.${azar.entero(0, 255)}`) })
      .returning();
    const peso = pesoReputacion({ aceptados, rechazados, creadaEn: creadoEn }, ahora);
    await db.insert(t.reputacion).values({ usuarioId: u!.id, aceptados, rechazados, peso });
    await db.insert(t.consentimiento).values({ usuarioId: u!.id, finalidad: 'tratamiento_datos', versionPolitica: '1.0', otorgadoEn: creadoEn });
    return { id: u!.id, peso };
  };
  await nuevaCuenta('demo_reportante', 'reportante@preciojusto.test', 'reportante', 90, 12, 0);
  await nuevaCuenta('demo_moderador', 'moderador@preciojusto.test', 'moderador', 200, 0, 0);
  const comercio = await nuevaCuenta('demo_comercio', 'comercio@preciojusto.test', 'comercio', 30, 0, 0);
  for (let i = 1; i <= 60; i++) {
    cuentas.push(await nuevaCuenta(`vecino_${String(i).padStart(2, '0')}`, `sintetico${i}@preciojusto.test`, 'reportante', azar.entero(5, 400), azar.entero(0, 40), azar.entero(0, 3)));
  }

  // Referencia mayorista real (SIPSA, DANE) para los productos frescos mapeados.
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- ruta fija derivada de __dirname
  const csv = readFileSync(path.resolve(__dirname, '../../semillas/sipsa_armenia_mercar.csv'), 'utf8').trim().split('\n').slice(1);
  for (const linea of csv) {
    const m = linea.match(/^([^,]+),"([^"]+)","([^"]+)",([\d.]+)$/);
    if (!m) continue;
    const productoId = productoPorSipsa.get(normalizarNombre(m[3]!)) ?? null;
    await db.insert(t.referenciaMayorista).values({ fecha: m[1]!, mercado: m[2]!, nombreSipsa: m[3]!.trim().replace(/\s+/g, ' '), precioKg: Number(m[4]), productoId }).onConflictDoNothing();
  }

  // Reportes sintéticos coherentes por establecimiento y confirmaciones.
  const pares: Array<{ presentacionId: string; establecimientoId: string }> = [];
  const precioUnidadPorPresentacion = new Map<string, number[]>();
  let reportes = 0;
  let votos = 0;
  for (const e of establecimientos) {
    for (const p of presentaciones) {
      if (e.perfil === 'plaza' && !p.fresco) continue;
      if (azar.siguiente() > COBERTURA[e.perfil]) continue;
      const factorFresco = p.fresco && e.perfil === 'tienda' ? 1.04 : 1;
      const precioTienda = p.precioBase * FACTOR_PERFIL[e.perfil] * factorFresco * (1 + azar.normal(0.03));
      const n = azar.elegir([1, 1, 1, 2, 2, 2, 2, 3, 3, 4]);
      const autores = new Set<number>();
      while (autores.size < n) autores.add(azar.entero(0, cuentas.length - 1));
      const ids: string[] = [];
      const edadMax = p.fresco ? azar.elegir([2, 4, 6]) : azar.elegir([6, 12, 20, 28]);
      for (const a of autores) {
        const valor = redondear50(precioTienda * (1 + azar.normal(0.006)));
        const pu = precioPorUnidad(valor, { cantidad: p.cantidad, unidad: p.unidad, unidadesPorEmpaque: p.empaque }).valor;
        const [r] = await db
          .insert(t.reportePrecio)
          .values({ presentacionId: p.id, establecimientoId: e.id, usuarioId: cuentas[a]!.id, fuente: cuentas[a]!.id, valorCop: valor, precioUnidad: pu, observadoEn: dias(azar.entre(0.1, edadMax)), origen: 'sintetico', cercaniaVerificada: azar.siguiente() < 0.7, precision: 'media', conFoto: azar.siguiente() < 0.15 })
          .returning({ id: t.reportePrecio.id });
        ids.push(r!.id);
        reportes++;
        precioUnidadPorPresentacion.set(p.id, [...(precioUnidadPorPresentacion.get(p.id) ?? []), pu]);
      }
      if (azar.siguiente() < 0.3) {
        let votante = azar.entero(0, cuentas.length - 1);
        while (autores.has(votante)) votante = (votante + 1) % cuentas.length;
        await db.insert(t.votoPrecio).values({ reporteId: ids[0]!, usuarioId: cuentas[votante]!.id, fuente: cuentas[votante]!.id, tipo: 'confirmacion', cercaniaVerificada: true, creadoEn: dias(azar.entre(0, 2)) });
        votos++;
      }
      pares.push({ presentacionId: p.id, establecimientoId: e.id });
    }
  }

  // Errores típicos inyectados (≈ 2 %): dígito de más o de menos, o precio de otra presentación.
  let anomalos = 0;
  for (const par of pares) {
    if (azar.siguiente() > 0.02) continue;
    const p = presentaciones.find((x) => x.id === par.presentacionId)!;
    const valor = redondear50(p.precioBase * azar.elegir([10, 0.1, 2.4]));
    const pu = precioPorUnidad(valor, { cantidad: p.cantidad, unidad: p.unidad, unidadesPorEmpaque: p.empaque }).valor;
    const deteccion = detectarAnomalia(pu, { estadistica: estadisticaRobusta(precioUnidadPorPresentacion.get(p.id) ?? []) });
    const autor = azar.elegir(cuentas);
    await db.insert(t.reportePrecio).values({ ...par, usuarioId: autor.id, fuente: autor.id, valorCop: valor, precioUnidad: pu, observadoEn: dias(azar.entre(0.1, 2)), origen: 'sintetico', anomalo: deteccion.anomalo, desviacion: deteccion.desviacion ?? null });
    anomalos++;
  }
  // Cuenta de comercio de demostración: un establecimiento verificado con precios oficiales y una promoción (ADR-0012, ADR-0025).
  const tienda = establecimientos.find((e) => e.perfil === 'tienda')!;
  const [perfil] = await db
    .insert(t.perfilComercio)
    .values({ establecimientoId: tienda.id, usuarioId: comercio.id, estado: 'verificado', relacion: 'propietario', evidencia: 'Dato de demostración', creadoEn: dias(20), verificadoEn: dias(19) })
    .returning();
  const oficiales = presentaciones.filter((p) => !p.fresco).slice(0, 4);
  for (const p of oficiales) {
    const valor = redondear50(p.precioBase * FACTOR_PERFIL.tienda * 0.98);
    await db.insert(t.precioOficial).values({ perfilId: perfil!.id, presentacionId: p.id, valorCop: valor, publicadoEn: dias(3), confirmadoEn: dias(1) });
    if (!pares.some((x) => x.presentacionId === p.id && x.establecimientoId === tienda.id)) pares.push({ presentacionId: p.id, establecimientoId: tienda.id });
  }
  await db.insert(t.promocion).values({ perfilId: perfil!.id, presentacionId: oficiales[0]!.id, tipo: 'descuento_porcentual', porcentaje: 10, inicio: dias(1), fin: new Date(ahora.getTime() + 20 * 86_400_000), condiciones: 'Dato de demostración' });

  return { productos: PRODUCTOS.length, presentaciones: presentaciones.length, establecimientos: establecimientos.length, cuentas: cuentas.length + 3, reportes, votos, anomalos, pares };
}

async function principal(): Promise<void> {
  const config = cargarConfig();
  const pool = crearPool(config.DATABASE_URL, 5);
  const db = crearDb(pool);
  await migrar(db);
  const reiniciar = process.argv.includes('--reiniciar');
  const [{ n }] = (await db.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM categoria`)).rows as [{ n: number }];
  if (n > 0 && !reiniciar) {
    console.log('La base ya tiene datos; use --reiniciar para volver a sembrar.');
    await pool.end();
    return;
  }
  if (reiniciar) {
    await db.execute(sql`TRUNCATE auditoria, caso_moderacion, solicitud_correccion, referencia_mayorista, precio_vigente, voto_precio,
      reporte_precio, establecimiento, sinonimo, presentacion, producto, categoria, consentimiento, reputacion, usuario CASCADE`);
  }
  const ahora = new Date();
  const r = await sembrar(db, { ahora, contrasenaDemo: process.env['SEMILLA_CONTRASENA_DEMO'] ?? 'PrecioJusto-demo-2026', claveCifrado: config.CLAVE_CIFRADO });
  console.log(`Sembrado: ${JSON.stringify({ ...r, pares: r.pares.length })}`);

  const app = await NestFactory.createApplicationContext(SemillasModulo, { logger: ['error', 'warn'] });
  const proyector = app.get(ProyectorPrecioVigente);
  for (const p of r.pares) await db.transaction((tx) => proyector.recalcular(tx, p.presentacionId, p.establecimientoId, ahora));
  const estados = await db.execute(sql`SELECT estado, count(*)::int AS n FROM precio_vigente GROUP BY estado ORDER BY estado`);
  console.log(`Proyección: ${JSON.stringify(estados.rows)}`);
  await app.close();
  await pool.end();
}

if (require.main === module) void principal();
