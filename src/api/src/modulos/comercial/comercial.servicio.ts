import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { NuevaPromocion, PerfilComercio, PrecioOficial, PrecioOficialEntrada, PromocionComercio, Reclamo, ResultadoCarga } from '@pj/contracts';
import { describirPromocion, excedentes, puedeAgregar, validarPromocion, type Promocion } from '@pj/domain';
import { and, asc, count, eq, gte, inArray, lte, ne } from 'drizzle-orm';
import { BusEventos } from '../../comun/eventos';
import { ErrorHttp } from '../../comun/http';
import { Reloj } from '../../comun/reloj';
import { DB, type Db, type Ejecutor } from '../../infra/db';
import { establecimiento, perfilComercio, precioOficial, precioVigente, presentacion, promocion } from '../../infra/esquema';
import { ModeracionServicio } from '../moderacion';
import { ProyectorPrecioVigente } from '../precios';
import { SuscripcionesServicio } from '../suscripciones';

type FilaPerfil = typeof perfilComercio.$inferSelect;
type FilaPromocion = typeof promocion.$inferSelect;

const MAX_LINEAS_CSV = 1000;
export const TIPO_CASO_RECLAMO = 'reclamo_comercio';
/** ADR-0027 y Ley 1581: la prueba declarada solo se conserva mientras el reclamo está pendiente. */
const EVIDENCIA_ELIMINADA = '[eliminada al resolver el reclamo]';

/** Convierte una fila de promoción en la promoción del dominio. */
export function aPromocion(p: FilaPromocion): Promocion {
  const vigencia = { inicio: p.inicio, fin: p.fin };
  if (p.tipo === 'descuento_porcentual') return { tipo: 'descuento_porcentual', porcentaje: p.porcentaje ?? 0, ...vigencia };
  if (p.tipo === 'precio_especial') return { tipo: 'precio_especial', precioEspecialCop: p.precioEspecialCop ?? 0, ...vigencia };
  return { tipo: 'pague_lleve', pague: p.pague ?? 0, lleve: p.lleve ?? 0, ...vigencia };
}

/**
 * Módulo comercial (ADR-0024): reclamo de establecimientos verificado por moderación (ADR-0027), precios
 * oficiales (ADR-0012) y promociones (ADR-0025), con los límites del plan vigente (RF-C11, RN-C08).
 */
@Injectable()
export class ComercialServicio {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly reloj: Reloj,
    private readonly proyector: ProyectorPrecioVigente,
    private readonly moderacion: ModeracionServicio,
    private readonly suscripciones: SuscripcionesServicio,
    private readonly eventos: BusEventos,
  ) {}

  /* ---------------- Reclamo y perfiles ---------------- */

  /** RF-C01 y RF-C11: reclamar un establecimiento dentro del límite del plan. */
  async reclamar(usuarioId: string, r: Reclamo): Promise<{ perfilId: string }> {
    const limites = await this.suscripciones.limites(usuarioId);
    return this.db.transaction(async (tx) => {
      const [est] = await tx.select().from(establecimiento).where(eq(establecimiento.id, r.establecimientoId));
      if (!est) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Establecimiento no encontrado');
      const [ocupado] = await tx
        .select({ id: perfilComercio.id })
        .from(perfilComercio)
        .where(and(eq(perfilComercio.establecimientoId, r.establecimientoId), ne(perfilComercio.estado, 'rechazado')));
      if (ocupado) {
        throw new ErrorHttp(HttpStatus.CONFLICT, 'Este establecimiento ya tiene un reclamo', 'Si es tuyo y no lo reclamaste, solicita una corrección desde la comparación.');
      }
      const [{ n } = { n: 0 }] = await tx
        .select({ n: count() })
        .from(perfilComercio)
        .where(and(eq(perfilComercio.usuarioId, usuarioId), ne(perfilComercio.estado, 'rechazado')));
      if (!puedeAgregar(limites.establecimientos, n)) {
        throw new ErrorHttp(HttpStatus.CONFLICT, 'Llegaste al límite de establecimientos de tu plan', `Tu plan permite ${limites.establecimientos}. Puedes ampliarlo desde «Plan de comercio».`);
      }
      const [perfil] = await tx.insert(perfilComercio).values({ establecimientoId: est.id, usuarioId, relacion: r.relacion, evidencia: r.evidencia }).returning();
      await this.moderacion.abrirCaso(
        {
          tipo: TIPO_CASO_RECLAMO,
          objetoTipo: 'perfil_comercio',
          objetoId: perfil!.id,
          motivo: `Reclamo de «${est.nombre}» como ${r.relacion}. Prueba declarada: ${r.evidencia}`,
          prioridad: 2,
        },
        tx,
      );
      return { perfilId: perfil!.id };
    });
  }

  /** ADR-0027: un moderador verifica o rechaza el reclamo (se registra en la moderación como extensión). */
  async decidirReclamo(ejecutor: Ejecutor, perfilId: string, decision: 'verificar' | 'rechazar'): Promise<void> {
    const [p] = await ejecutor.select().from(perfilComercio).where(eq(perfilComercio.id, perfilId));
    if (!p) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Reclamo no encontrado');
    if (decision === 'rechazar') {
      await ejecutor.update(perfilComercio).set({ estado: 'rechazado', evidencia: EVIDENCIA_ELIMINADA }).where(eq(perfilComercio.id, perfilId));
      return;
    }
    await ejecutor.update(perfilComercio).set({ estado: 'verificado', verificadoEn: this.reloj.ahora(), evidencia: EVIDENCIA_ELIMINADA }).where(eq(perfilComercio.id, perfilId));
  }

  /** RN-C08: los establecimientos verificados por encima del límite del plan quedan en solo lectura. */
  private async soloLectura(usuarioId: string, perfiles: FilaPerfil[]): Promise<Set<string>> {
    const { establecimientos } = await this.suscripciones.limites(usuarioId);
    const verificados = perfiles.filter((p) => p.estado === 'verificado').map((p) => ({ id: p.id, creadoEn: p.verificadoEn ?? p.creadoEn }));
    return new Set(excedentes(verificados, establecimientos).map((p) => p.id));
  }

  async perfiles(usuarioId: string): Promise<PerfilComercio[]> {
    const filas = await this.db
      .select({ p: perfilComercio, e: establecimiento })
      .from(perfilComercio)
      .innerJoin(establecimiento, eq(establecimiento.id, perfilComercio.establecimientoId))
      .where(eq(perfilComercio.usuarioId, usuarioId))
      .orderBy(asc(perfilComercio.creadoEn));
    const lectura = await this.soloLectura(
      usuarioId,
      filas.map((f) => f.p),
    );
    const ahora = this.reloj.ahora();
    const resultado: PerfilComercio[] = [];
    for (const { p, e } of filas) {
      const [{ precios } = { precios: 0 }] = await this.db.select({ precios: count() }).from(precioOficial).where(and(eq(precioOficial.perfilId, p.id), eq(precioOficial.estado, 'vigente')));
      const [{ promos } = { promos: 0 }] = await this.db
        .select({ promos: count() })
        .from(promocion)
        .where(and(eq(promocion.perfilId, p.id), eq(promocion.estado, 'activa'), lte(promocion.inicio, ahora), gte(promocion.fin, ahora)));
      resultado.push({
        id: p.id,
        establecimiento: { id: e.id, nombre: e.nombre, barrio: e.barrio, direccion: e.direccion },
        estado: p.estado as PerfilComercio['estado'],
        soloLectura: lectura.has(p.id),
        preciosOficiales: precios,
        promocionesActivas: promos,
        creadoEn: p.creadoEn.toISOString(),
        verificadoEn: p.verificadoEn?.toISOString() ?? null,
      });
    }
    return resultado;
  }

  /** Perfil verificado de la cuenta; para escribir, además debe estar dentro del límite del plan. */
  private async perfilPropio(usuarioId: string, perfilId: string, escritura: boolean): Promise<FilaPerfil> {
    const propios = await this.db.select().from(perfilComercio).where(eq(perfilComercio.usuarioId, usuarioId));
    const p = propios.find((x) => x.id === perfilId);
    if (!p) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Establecimiento no encontrado entre los tuyos');
    if (p.estado !== 'verificado') throw new ErrorHttp(HttpStatus.FORBIDDEN, 'El establecimiento aún no está verificado');
    if (escritura && (await this.soloLectura(usuarioId, propios)).has(p.id)) {
      throw new ErrorHttp(HttpStatus.FORBIDDEN, 'Este establecimiento supera el límite de tu plan', 'Está en solo lectura: amplía tu plan para volver a editarlo.');
    }
    return p;
  }

  /* ---------------- Precios oficiales (RF-C02, ADR-0012) ---------------- */

  async precios(usuarioId: string, perfilId: string): Promise<PrecioOficial[]> {
    await this.perfilPropio(usuarioId, perfilId, false);
    const filas = await this.db
      .select({ o: precioOficial, d: presentacion.descripcion, productoId: presentacion.productoId })
      .from(precioOficial)
      .innerJoin(presentacion, eq(presentacion.id, precioOficial.presentacionId))
      .where(and(eq(precioOficial.perfilId, perfilId), eq(precioOficial.estado, 'vigente')))
      .orderBy(asc(presentacion.descripcion));
    return filas.map(({ o, d, productoId }) => ({
      id: o.id,
      presentacion: { id: o.presentacionId, descripcion: d, productoId },
      valorCop: o.valorCop,
      publicadoEn: o.publicadoEn.toISOString(),
      confirmadoEn: o.confirmadoEn.toISOString(),
    }));
  }

  /** Publica o cambia un precio oficial y recalcula la proyección en la misma transacción (EC-02). */
  private async publicarEn(tx: Ejecutor, perfil: FilaPerfil, e: PrecioOficialEntrada, ahora: Date): Promise<void> {
    const [pres] = await tx.select({ id: presentacion.id }).from(presentacion).where(eq(presentacion.id, e.presentacionId));
    if (!pres) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Presentación no encontrada');
    await tx
      .update(precioOficial)
      .set({ estado: 'reemplazado' })
      .where(and(eq(precioOficial.perfilId, perfil.id), eq(precioOficial.presentacionId, e.presentacionId), eq(precioOficial.estado, 'vigente')));
    await tx.insert(precioOficial).values({ perfilId: perfil.id, presentacionId: e.presentacionId, valorCop: e.valorCop, publicadoEn: ahora, confirmadoEn: ahora });
    await this.proyector.recalcular(tx, e.presentacionId, perfil.establecimientoId, ahora);
  }

  async publicarPrecio(usuarioId: string, perfilId: string, e: PrecioOficialEntrada): Promise<void> {
    const perfil = await this.perfilPropio(usuarioId, perfilId, true);
    const ahora = this.reloj.ahora();
    await this.db.transaction((tx) => this.publicarEn(tx, perfil, e, ahora));
    this.eventos.emitir('precios.cambiaron', { presentacionId: e.presentacionId, establecimientoId: perfil.establecimientoId });
  }

  /** ADR-0016: «sigue igual» renueva la vigencia de los precios oficiales sin volver a escribirlos. */
  async sigueIgual(usuarioId: string, perfilId: string, presentacionIds?: string[]): Promise<{ confirmados: number }> {
    const perfil = await this.perfilPropio(usuarioId, perfilId, true);
    const ahora = this.reloj.ahora();
    const confirmados = await this.db.transaction(async (tx) => {
      const filtro = and(eq(precioOficial.perfilId, perfil.id), eq(precioOficial.estado, 'vigente'), presentacionIds?.length ? inArray(precioOficial.presentacionId, presentacionIds) : undefined);
      const filas = await tx.update(precioOficial).set({ confirmadoEn: ahora }).where(filtro).returning({ presentacionId: precioOficial.presentacionId });
      for (const f of filas) await this.proyector.recalcular(tx, f.presentacionId, perfil.establecimientoId, ahora);
      return filas.length;
    });
    this.eventos.emitir('precios.cambiaron', { establecimientoId: perfil.establecimientoId });
    return { confirmados };
  }

  /** RF-C02: carga por archivo; cada línea es «GTIN o identificador de presentación; valor en pesos». */
  async cargarCsv(usuarioId: string, perfilId: string, contenido: string): Promise<ResultadoCarga> {
    const perfil = await this.perfilPropio(usuarioId, perfilId, true);
    const lineas = contenido.split(/\r?\n/).map((t, i) => ({ linea: i + 1, texto: t.trim() }));
    const utiles = lineas.filter((l) => l.texto && !/^(gtin|presentaci|c[oó]digo)/i.test(l.texto));
    if (utiles.length > MAX_LINEAS_CSV) throw new ErrorHttp(HttpStatus.BAD_REQUEST, `El archivo admite hasta ${MAX_LINEAS_CSV} líneas`);
    const errores: ResultadoCarga['errores'] = [];
    let publicados = 0;
    const ahora = this.reloj.ahora();
    for (const { linea, texto } of utiles) {
      const [clave = '', valorTexto = ''] = texto.split(/[;,\t]/).map((x) => x.trim());
      const valorCop = Number(valorTexto.replace(/[^\d]/g, ''));
      if (!(valorCop >= 50 && valorCop <= 5_000_000)) {
        errores.push({ linea, texto, motivo: 'El valor debe estar entre $ 50 y $ 5.000.000, solo con números' });
        continue;
      }
      const porId = /^[0-9a-f-]{36}$/i.test(clave);
      const [pres] = await this.db
        .select({ id: presentacion.id })
        .from(presentacion)
        .where(porId ? eq(presentacion.id, clave) : eq(presentacion.gtin, clave));
      if (!pres) {
        errores.push({ linea, texto, motivo: 'No encontramos un producto con ese código' });
        continue;
      }
      await this.db.transaction((tx) => this.publicarEn(tx, perfil, { presentacionId: pres.id, valorCop }, ahora));
      publicados++;
    }
    if (publicados > 0) this.eventos.emitir('precios.cambiaron', { establecimientoId: perfil.establecimientoId });
    return { publicados, errores };
  }

  /* ---------------- Promociones (RF-C03, ADR-0025) ---------------- */

  /** Promociones activas que superan el límite del plan: quedan en pausa, empezando por las más recientes (RN-C08). */
  async promocionesPausadas(usuarioId: string, perfilId: string, ahora: Date, ejecutor: Ejecutor = this.db): Promise<Set<string>> {
    const { promocionesPorEstablecimiento } = await this.suscripciones.limites(usuarioId);
    const activas = await ejecutor
      .select({ id: promocion.id, creadoEn: promocion.creadoEn })
      .from(promocion)
      .where(and(eq(promocion.perfilId, perfilId), eq(promocion.estado, 'activa'), gte(promocion.fin, ahora)));
    return new Set(excedentes(activas, promocionesPorEstablecimiento).map((p) => p.id));
  }

  async promociones(usuarioId: string, perfilId: string): Promise<PromocionComercio[]> {
    await this.perfilPropio(usuarioId, perfilId, false);
    const ahora = this.reloj.ahora();
    const pausadas = await this.promocionesPausadas(usuarioId, perfilId, ahora);
    const filas = await this.db
      .select({ p: promocion, d: presentacion.descripcion })
      .from(promocion)
      .innerJoin(presentacion, eq(presentacion.id, promocion.presentacionId))
      .where(eq(promocion.perfilId, perfilId))
      .orderBy(asc(promocion.inicio));
    return filas.map(({ p, d }) => ({
      id: p.id,
      presentacion: { id: p.presentacionId, descripcion: d },
      tipo: p.tipo as PromocionComercio['tipo'],
      descripcion: describirPromocion(aPromocion(p)),
      inicio: p.inicio.toISOString(),
      fin: p.fin.toISOString(),
      condiciones: p.condiciones,
      estado:
        p.estado === 'retirada' ? 'retirada' : p.fin < ahora ? 'vencida' : pausadas.has(p.id) ? 'pausada' : p.inicio > ahora ? 'programada' : 'activa',
    }));
  }

  async crearPromocion(usuarioId: string, perfilId: string, d: NuevaPromocion): Promise<{ id: string }> {
    const perfil = await this.perfilPropio(usuarioId, perfilId, true);
    const ahora = this.reloj.ahora();
    const datos = { ...d, inicio: new Date(d.inicio), fin: new Date(d.fin) };
    const [regular] = await this.db
      .select({ valor: precioVigente.valorCop })
      .from(precioVigente)
      .where(and(eq(precioVigente.presentacionId, d.presentacionId), eq(precioVigente.establecimientoId, perfil.establecimientoId)));
    validarPromocion(datos, regular?.valor ?? null);
    if (datos.fin < ahora) throw new ErrorHttp(HttpStatus.UNPROCESSABLE_ENTITY, 'La promoción ya habría terminado');
    const { promocionesPorEstablecimiento } = await this.suscripciones.limites(usuarioId);
    const [{ activas } = { activas: 0 }] = await this.db
      .select({ activas: count() })
      .from(promocion)
      .where(and(eq(promocion.perfilId, perfil.id), eq(promocion.estado, 'activa'), gte(promocion.fin, ahora)));
    if (!puedeAgregar(promocionesPorEstablecimiento, activas)) {
      throw new ErrorHttp(HttpStatus.CONFLICT, 'Llegaste al límite de promociones de tu plan', `Tu plan permite ${promocionesPorEstablecimiento} promociones activas por establecimiento.`);
    }
    const [p] = await this.db
      .insert(promocion)
      .values({
        perfilId: perfil.id,
        presentacionId: d.presentacionId,
        tipo: d.tipo,
        porcentaje: d.tipo === 'descuento_porcentual' ? d.porcentaje : null,
        precioEspecialCop: d.tipo === 'precio_especial' ? d.precioEspecialCop : null,
        pague: d.tipo === 'pague_lleve' ? d.pague : null,
        lleve: d.tipo === 'pague_lleve' ? d.lleve : null,
        inicio: datos.inicio,
        fin: datos.fin,
        condiciones: d.condiciones ?? null,
      })
      .returning({ id: promocion.id });
    this.eventos.emitir('precios.cambiaron', { establecimientoId: perfil.establecimientoId });
    return { id: p!.id };
  }

  async retirarPromocion(usuarioId: string, promocionId: string): Promise<void> {
    const [fila] = await this.db
      .select({ p: promocion })
      .from(promocion)
      .innerJoin(perfilComercio, eq(perfilComercio.id, promocion.perfilId))
      .where(and(eq(promocion.id, promocionId), eq(perfilComercio.usuarioId, usuarioId)));
    if (!fila) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Promoción no encontrada');
    await this.db.update(promocion).set({ estado: 'retirada' }).where(eq(promocion.id, promocionId));
    this.eventos.emitir('precios.cambiaron', {});
  }
}

