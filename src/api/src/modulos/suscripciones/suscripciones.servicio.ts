import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfiguracionPago, EstadoPago, EventoPago, MetodoPago, MiSuscripcion, NuevaSuscripcion, NuevoMetodoPago, PagoHistorial, Renovacion } from '@pj/contracts';
import {
  admiteRenovacion,
  aplicarPago,
  cancelarSuscripcion,
  coincidePago,
  debeRenovar,
  enmascararTelefono,
  etiquetaMetodo,
  nuevoPredeterminado,
  PLANES,
  planVigente,
  precioPlan,
  puedeGuardarMetodo,
  referenciaPago,
  vencerSuscripcion,
  type MarcaTarjeta,
  type Plan,
  type Suscripcion,
} from '@pj/domain';
import { and, count, desc, eq, gte, inArray, isNull, lt, lte } from 'drizzle-orm';
import { z } from 'zod';
import { CONFIG, type Config } from '../../comun/config';
import { Cifrador, CIFRADOR } from '../../comun/cripto';
import { BusEventos } from '../../comun/eventos';
import { ErrorHttp } from '../../comun/http';
import { Reloj } from '../../comun/reloj';
import { DB, type Db, type Ejecutor } from '../../infra/db';
import { auditoria, eventoPago, metodoPago, pago, suscripcion, usuario } from '../../infra/esquema';
import { eventoAutentico, PasarelaPagos, type Aceptacion, type MetodoTransaccion, type Transaccion } from './pasarela';

type FilaSuscripcion = typeof suscripcion.$inferSelect;
type FilaMetodo = typeof metodoPago.$inferSelect;
type FilaPago = typeof pago.$inferSelect;

const CONCILIAR_DESPUES_MS = 2 * 60_000;
const ABANDONAR_DESPUES_MS = 24 * 3_600_000;
const VENTANA_RENOVACION_MS = 24 * 3_600_000;
const FINALES = new Set(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR']);

const TransaccionEvento = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  reference: z.string().min(1),
  status: z.enum(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'PENDING']),
  amount_in_cents: z.number().int(),
  currency: z.string(),
});

const aDominio = (s: FilaSuscripcion): Suscripcion => ({
  plan: s.plan as Suscripcion['plan'],
  periodo: s.periodo as Suscripcion['periodo'],
  estado: s.estado as Suscripcion['estado'],
  vigenteHasta: s.vigenteHasta,
});

const aMetodo = (m: FilaMetodo): MetodoPago => ({
  id: m.id,
  tipo: m.tipo as 'CARD' | 'NEQUI',
  etiqueta: m.tipo === 'CARD' ? etiquetaMetodo({ tipo: 'CARD', marca: (m.marca ?? 'OTRA') as MarcaTarjeta, ultimos4: m.ultimos4 ?? '' }) : `Nequi ${m.telefono ?? ''}`,
  marca: m.marca,
  ultimos4: m.ultimos4,
  telefono: m.telefono,
  estado: m.estado as 'activo' | 'pendiente',
  predeterminado: m.predeterminado,
  creadoEn: m.creadoEn.toISOString(),
});

const aEstadoPago = (p: FilaPago): EstadoPago => ({ referencia: p.referencia, estado: p.estado as EstadoPago['estado'], urlPagoAsincrono: p.estado === 'pendiente' ? p.urlPagoAsincrono : null });

export type ResultadoEvento = 'aplicado' | 'rechazado' | 'repetido' | 'desconocido' | 'no_coincide' | 'sin_cambios';

/**
 * Suscripciones de comercios (ADR-0028, ADR-0030, ADR-0031): checkout propio con tarjeta, Nequi o PSE a
 * través de la pasarela, métodos guardados y renovación automática. El núcleo no depende de este módulo.
 */
@Injectable()
export class SuscripcionesServicio {
  private readonly log = new Logger('Suscripciones');

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(CONFIG) private readonly config: Config,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    private readonly reloj: Reloj,
    private readonly pasarela: PasarelaPagos,
    private readonly eventos: BusEventos,
  ) {}

  get habilitado(): boolean {
    return this.config.PAGOS_HABILITADOS === 'true';
  }

  catalogo() {
    return (Object.keys(PLANES) as Plan[]).map((plan) => ({ plan, ...PLANES[plan] }));
  }

  /** Las fallas de la pasarela solo afectan al pago (EC-16). */
  private async conPasarela<T>(operacion: () => Promise<T>): Promise<T> {
    try {
      return await operacion();
    } catch (e) {
      if (e instanceof ErrorHttp) throw e;
      this.log.warn(`Pasarela: ${(e as Error).message}`);
      throw new ErrorHttp(HttpStatus.SERVICE_UNAVAILABLE, 'La pasarela de pagos no está disponible', 'Inténtalo de nuevo en unos minutos.');
    }
  }

  async configuracion(): Promise<ConfiguracionPago> {
    const terminos = await this.conPasarela(() => this.pasarela.terminos());
    return { pasarela: this.pasarela.nombre, ...this.pasarela.configuracionNavegador(), terminos };
  }

  bancosPse() {
    return this.conPasarela(() => this.pasarela.bancosPse());
  }

  private async ultima(usuarioId: string, ejecutor: Ejecutor = this.db): Promise<FilaSuscripcion | null> {
    const [s] = await ejecutor.select().from(suscripcion).where(eq(suscripcion.usuarioId, usuarioId)).orderBy(desc(suscripcion.creadoEn)).limit(1);
    return s ?? null;
  }

  private async correo(usuarioId: string): Promise<string> {
    const [u] = await this.db.select({ correo: usuario.correoCifrado }).from(usuario).where(eq(usuario.id, usuarioId));
    return u ? this.cifrador.descifrar(u.correo) : 'sin-correo@preciojusto.test';
  }

  /** Límites del plan vigente de una cuenta; los consulta el módulo comercial (RF-C11). */
  async limites(usuarioId: string) {
    const s = this.habilitado ? await this.ultima(usuarioId) : null;
    const plan = planVigente(s ? aDominio(s) : null, this.reloj.ahora());
    return { plan, establecimientos: PLANES[plan].establecimientos, promocionesPorEstablecimiento: PLANES[plan].promocionesPorEstablecimiento };
  }

  async mia(usuarioId: string): Promise<MiSuscripcion> {
    const s = await this.ultima(usuarioId);
    const l = await this.limites(usuarioId);
    return {
      planVigente: l.plan,
      limites: { establecimientos: l.establecimientos, promocionesPorEstablecimiento: l.promocionesPorEstablecimiento },
      suscripcion: s
        ? {
            id: s.id,
            plan: s.plan as Plan,
            periodo: s.periodo as 'mensual' | 'anual',
            estado: s.estado as Suscripcion['estado'],
            vigenteHasta: s.vigenteHasta?.toISOString() ?? null,
            renovacionAutomatica: s.renovacionAutomatica,
            metodoPagoId: s.metodoPagoId,
          }
        : null,
      pasarela: this.pasarela.nombre,
    };
  }

  /* ---------------- Métodos de pago (RN-C10) ---------------- */

  private async metodosActivos(usuarioId: string, ejecutor: Ejecutor = this.db): Promise<FilaMetodo[]> {
    return ejecutor
      .select()
      .from(metodoPago)
      .where(and(eq(metodoPago.usuarioId, usuarioId), isNull(metodoPago.eliminadoEn)))
      .orderBy(desc(metodoPago.creadoEn));
  }

  async metodos(usuarioId: string): Promise<MetodoPago[]> {
    const lista = await this.metodosActivos(usuarioId);
    // Un Nequi pendiente se activa cuando el titular acepta la suscripción en su aplicación.
    for (const m of lista.filter((x) => x.estado === 'pendiente' && x.tokenPendiente)) {
      const estado = await this.pasarela.estadoTokenNequi(m.tokenPendiente!).catch(() => 'PENDING' as const);
      if (estado === 'APPROVED') await this.activarNequi(usuarioId, m);
      else if (estado === 'DECLINED') await this.db.update(metodoPago).set({ eliminadoEn: this.reloj.ahora() }).where(eq(metodoPago.id, m.id));
    }
    return (await this.metodosActivos(usuarioId)).map(aMetodo);
  }

  private async activarNequi(usuarioId: string, m: FilaMetodo): Promise<void> {
    const terminos = await this.pasarela.terminos();
    const fuenteId = await this.pasarela.crearFuente({ tipo: 'NEQUI', token: m.tokenPendiente!, correo: await this.correo(usuarioId), ...terminos });
    await this.db.update(metodoPago).set({ fuenteId, estado: 'activo', tokenPendiente: null }).where(eq(metodoPago.id, m.id));
  }

  private async guardarMetodo(usuarioId: string, datos: Omit<typeof metodoPago.$inferInsert, 'usuarioId' | 'predeterminado'>): Promise<FilaMetodo> {
    return this.db.transaction(async (tx) => {
      const actuales = await this.metodosActivos(usuarioId, tx);
      if (!puedeGuardarMetodo(actuales.length)) throw new ErrorHttp(HttpStatus.CONFLICT, 'Ya tienes cinco métodos guardados', 'Elimina uno antes de agregar otro.');
      const [m] = await tx
        .insert(metodoPago)
        .values({ usuarioId, ...datos, predeterminado: actuales.length === 0 })
        .returning();
      return m!;
    });
  }

  async agregarMetodo(usuarioId: string, d: NuevoMetodoPago): Promise<MetodoPago> {
    const correo = await this.correo(usuarioId);
    if (d.tipo === 'CARD') {
      const fuenteId = await this.conPasarela(() => this.pasarela.crearFuente({ tipo: 'CARD', token: d.token, correo, ...d.aceptacion }));
      return aMetodo(await this.guardarMetodo(usuarioId, { tipo: 'CARD', fuenteId, marca: d.marca, ultimos4: d.ultimos4 }));
    }
    const token = await this.conPasarela(() => this.pasarela.tokenizarNequi(d.telefono));
    if (token.estado === 'DECLINED') throw new ErrorHttp(HttpStatus.UNPROCESSABLE_ENTITY, 'Nequi rechazó la inscripción de esta cuenta');
    const m = await this.guardarMetodo(usuarioId, { tipo: 'NEQUI', estado: 'pendiente', tokenPendiente: token.id, telefono: enmascararTelefono(d.telefono) });
    if (token.estado === 'APPROVED') await this.conPasarela(() => this.activarNequi(usuarioId, m));
    const [actual] = await this.db.select().from(metodoPago).where(eq(metodoPago.id, m.id));
    return aMetodo(actual!);
  }

  private async metodoPropio(usuarioId: string, id: string, ejecutor: Ejecutor = this.db): Promise<FilaMetodo> {
    const [m] = await ejecutor
      .select()
      .from(metodoPago)
      .where(and(eq(metodoPago.id, id), eq(metodoPago.usuarioId, usuarioId), isNull(metodoPago.eliminadoEn)));
    if (!m) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Método de pago no encontrado');
    return m;
  }

  async predeterminar(usuarioId: string, id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await this.metodoPropio(usuarioId, id, tx);
      await tx.update(metodoPago).set({ predeterminado: false }).where(eq(metodoPago.usuarioId, usuarioId));
      await tx.update(metodoPago).set({ predeterminado: true }).where(eq(metodoPago.id, id));
    });
  }

  /** Elimina el método; si lo usaba la renovación automática, la renovación se desactiva. */
  async eliminarMetodo(usuarioId: string, id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const m = await this.metodoPropio(usuarioId, id, tx);
      await tx.update(metodoPago).set({ eliminadoEn: this.reloj.ahora(), predeterminado: false }).where(eq(metodoPago.id, id));
      if (m.predeterminado) {
        const nuevo = nuevoPredeterminado(await this.metodosActivos(usuarioId, tx));
        if (nuevo) await tx.update(metodoPago).set({ predeterminado: true }).where(eq(metodoPago.id, nuevo));
      }
      await tx
        .update(suscripcion)
        .set({ renovacionAutomatica: false, metodoPagoId: null })
        .where(and(eq(suscripcion.usuarioId, usuarioId), eq(suscripcion.metodoPagoId, id)));
    });
  }

  /** RN-C11: activar o desactivar la renovación automática con un método guardado. */
  async configurarRenovacion(usuarioId: string, r: Renovacion): Promise<void> {
    const s = await this.ultima(usuarioId);
    if (!s || s.estado !== 'activa') throw new ErrorHttp(HttpStatus.CONFLICT, 'Necesitas un plan activo para configurar la renovación');
    if (!r.automatica) {
      await this.db.update(suscripcion).set({ renovacionAutomatica: false }).where(eq(suscripcion.id, s.id));
      return;
    }
    const m = r.metodoId ? await this.metodoPropio(usuarioId, r.metodoId) : (await this.metodosActivos(usuarioId)).find((x) => x.predeterminado);
    if (!m || m.estado !== 'activo') throw new ErrorHttp(HttpStatus.UNPROCESSABLE_ENTITY, 'Elige un método de pago activo para la renovación automática');
    await this.db.update(suscripcion).set({ renovacionAutomatica: true, metodoPagoId: m.id }).where(eq(suscripcion.id, s.id));
  }

  /* ---------------- Pagos ---------------- */

  /** Crea la suscripción (o reutiliza la vigente o pendiente) y un pago con referencia única y monto del catálogo. */
  private async prepararPago(usuarioId: string, plan: 'comercio' | 'multisede', periodo: 'mensual' | 'anual', metodo: string, automatico = false) {
    const ahora = this.reloj.ahora();
    return this.db.transaction(async (tx) => {
      const actual = await this.ultima(usuarioId, tx);
      const vigente = actual ? planVigente(aDominio(actual), ahora) : 'esencial';
      if (actual && vigente !== 'esencial' && vigente !== plan) {
        throw new ErrorHttp(HttpStatus.CONFLICT, 'Ya tienes otro plan vigente', `Tu plan ${PLANES[vigente].nombre} sigue vigente; podrás cambiar de plan cuando venza.`);
      }
      const reutilizar = actual && (vigente !== 'esencial' || actual.estado === 'pendiente_pago');
      const [s] = reutilizar
        ? await tx.update(suscripcion).set({ plan, periodo }).where(eq(suscripcion.id, actual.id)).returning()
        : await tx.insert(suscripcion).values({ usuarioId, plan, periodo }).returning();
      const [{ n } = { n: 0 }] = await tx.select({ n: count() }).from(pago).where(eq(pago.suscripcionId, s!.id));
      const [p] = await tx
        .insert(pago)
        .values({ suscripcionId: s!.id, referencia: referenciaPago(s!.id, n + 1), ...precioPlan(plan, periodo), periodo, pasarela: this.pasarela.nombre, metodo, automatico })
        .returning();
      return { suscripcion: s!, pago: p! };
    });
  }

  /** Envía el cobro a la pasarela y aplica el resultado si ya es definitivo. */
  private async cobrar(p: FilaPago, metodo: MetodoTransaccion, aceptacion: Aceptacion, correo: string, descripcion: string): Promise<FilaPago> {
    const urlRetorno = new URL(`/api/v1/pagos/retorno?referencia=${encodeURIComponent(p.referencia)}`, this.config.URL_PUBLICA).toString();
    let t: Transaccion;
    try {
      t = await this.pasarela.crearTransaccion({ referencia: p.referencia, montoCentavos: p.montoCentavos, moneda: p.moneda, correo, descripcion, metodo, urlRetorno, ...aceptacion });
    } catch (e) {
      await this.db.update(pago).set({ estado: 'abandonado' }).where(eq(pago.id, p.id));
      this.log.warn(`No se pudo cobrar ${p.referencia}: ${(e as Error).message}`);
      throw new ErrorHttp(HttpStatus.SERVICE_UNAVAILABLE, 'La pasarela de pagos no está disponible', 'No se hizo ningún cobro. Inténtalo de nuevo en unos minutos.');
    }
    await this.db.update(pago).set({ transaccionId: t.id, urlPagoAsincrono: t.urlPagoAsincrono ?? null }).where(eq(pago.id, p.id));
    if (FINALES.has(t.estado)) await this.aplicarTransaccion(t, { origen: 'creacion' });
    const [actual] = await this.db.select().from(pago).where(eq(pago.id, p.id));
    return actual!;
  }

  /** RF-C09: checkout con tarjeta (nueva o guardada), Nequi o PSE; el monto lo fija el servidor (RN-C09). */
  async iniciarPago(usuarioId: string, d: NuevaSuscripcion): Promise<EstadoPago> {
    const correo = await this.correo(usuarioId);
    let metodo: MetodoTransaccion;
    let guardado: FilaMetodo | null = null;
    if (d.pago.tipo === 'GUARDADO') {
      guardado = await this.metodoPropio(usuarioId, d.pago.metodoId);
      if (guardado.estado !== 'activo' || !guardado.fuenteId) throw new ErrorHttp(HttpStatus.UNPROCESSABLE_ENTITY, 'Ese método de pago aún no está activo');
      metodo = { tipo: 'FUENTE', fuenteId: guardado.fuenteId, tipoFuente: guardado.tipo as 'CARD' | 'NEQUI' };
    } else if (d.pago.tipo === 'CARD' && d.pago.guardar) {
      // El token de tarjeta es de un solo uso: si se guarda, se cobra con la fuente creada a partir de él.
      const tarjeta = d.pago;
      const fuenteId = await this.conPasarela(() => this.pasarela.crearFuente({ tipo: 'CARD', token: tarjeta.token, correo, ...d.aceptacion }));
      guardado = await this.guardarMetodo(usuarioId, { tipo: 'CARD', fuenteId, marca: tarjeta.marca, ultimos4: tarjeta.ultimos4 });
      metodo = { tipo: 'FUENTE', fuenteId, tipoFuente: 'CARD' };
    } else if (d.pago.tipo === 'CARD') metodo = { tipo: 'CARD', token: d.pago.token };
    else if (d.pago.tipo === 'NEQUI') metodo = { tipo: 'NEQUI', telefono: d.pago.telefono };
    else metodo = { tipo: 'PSE', tipoPersona: d.pago.tipoPersona, tipoDocumento: d.pago.tipoDocumento, documento: d.pago.documento, banco: d.pago.banco, nombre: d.pago.nombre, telefono: d.pago.telefono };

    const nombreMetodo = guardado ? `${guardado.tipo}_GUARDADO` : d.pago.tipo;
    const { suscripcion: s, pago: p } = await this.prepararPago(usuarioId, d.plan, d.periodo, nombreMetodo);
    if (d.renovacionAutomatica && guardado && admiteRenovacion(guardado.tipo as 'CARD' | 'NEQUI')) {
      await this.db.update(suscripcion).set({ renovacionAutomatica: true, metodoPagoId: guardado.id }).where(eq(suscripcion.id, s.id));
    }
    return aEstadoPago(await this.cobrar(p, metodo, d.aceptacion, correo, `Plan ${PLANES[d.plan].nombre} ${d.periodo} - PrecioJusto`));
  }

  /** Estado de un pago del comercio; si sigue pendiente, se consulta a la pasarela (respaldo de los eventos). */
  async estadoPago(usuarioId: string, referencia: string): Promise<EstadoPago> {
    const [fila] = await this.db
      .select({ p: pago })
      .from(pago)
      .innerJoin(suscripcion, eq(pago.suscripcionId, suscripcion.id))
      .where(and(eq(pago.referencia, referencia), eq(suscripcion.usuarioId, usuarioId)));
    if (!fila) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Pago no encontrado');
    if (fila.p.estado === 'pendiente' && fila.p.transaccionId) {
      const t = await this.pasarela.consultarTransaccion(fila.p.transaccionId).catch(() => null);
      if (t && FINALES.has(t.estado)) await this.aplicarTransaccion(t, { origen: 'consulta' });
      else if (t?.urlPagoAsincrono && !fila.p.urlPagoAsincrono) await this.db.update(pago).set({ urlPagoAsincrono: t.urlPagoAsincrono }).where(eq(pago.id, fila.p.id));
      const [actual] = await this.db.select().from(pago).where(eq(pago.id, fila.p.id));
      return aEstadoPago(actual!);
    }
    return aEstadoPago(fila.p);
  }

  /** Historial de pagos de la cuenta, del más reciente al más antiguo, por páginas. */
  async historial(usuarioId: string, pagina: number, tamano: number): Promise<{ items: PagoHistorial[]; total: number }> {
    const filtro = eq(suscripcion.usuarioId, usuarioId);
    const [{ total } = { total: 0 }] = await this.db.select({ total: count() }).from(pago).innerJoin(suscripcion, eq(pago.suscripcionId, suscripcion.id)).where(filtro);
    const filas = await this.db
      .select({ p: pago, plan: suscripcion.plan, periodo: suscripcion.periodo })
      .from(pago)
      .innerJoin(suscripcion, eq(pago.suscripcionId, suscripcion.id))
      .where(filtro)
      .orderBy(desc(pago.creadoEn))
      .limit(tamano)
      .offset((pagina - 1) * tamano);
    return {
      total,
      items: filas.map((f) => ({
        referencia: f.p.referencia,
        plan: f.plan as Plan,
        periodo: (f.p.periodo ?? f.periodo) as 'mensual' | 'anual',
        metodo: f.p.metodo,
        automatico: f.p.automatico,
        montoCentavos: f.p.montoCentavos,
        moneda: f.p.moneda,
        estado: f.p.estado as PagoHistorial['estado'],
        creadoEn: f.p.creadoEn.toISOString(),
      })),
    };
  }

  /** RN-C07: cancelar evita nuevos periodos (y la renovación automática); los beneficios siguen hasta la fecha de fin. */
  async cancelar(usuarioId: string): Promise<void> {
    const s = await this.ultima(usuarioId);
    if (!s) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'No tienes una suscripción');
    const nueva = cancelarSuscripcion(aDominio(s));
    await this.db.update(suscripcion).set({ estado: nueva.estado, canceladaEn: this.reloj.ahora(), renovacionAutomatica: false }).where(eq(suscripcion.id, s.id));
  }

  /* ---------------- Confirmación (ADR-0030) ---------------- */

  /** Un evento solo se procesa si su firma es auténtica. */
  async procesarEvento(evento: EventoPago): Promise<ResultadoEvento> {
    if (!eventoAutentico(evento, this.config.PAGOS_SECRETO_EVENTOS)) throw new ErrorHttp(HttpStatus.UNAUTHORIZED, 'Firma del evento inválida');
    if (evento.event !== 'transaction.updated') return 'sin_cambios';
    const t = TransaccionEvento.parse(evento.data['transaction']);
    return this.aplicarTransaccion({ id: t.id, referencia: t.reference, estado: t.status, montoCentavos: t.amount_in_cents, moneda: t.currency }, evento);
  }

  /** Aplica el resultado de una transacción una sola vez, venga del evento, de la creación o de la consulta (RN-C09). */
  async aplicarTransaccion(t: Transaccion, carga: unknown): Promise<ResultadoEvento> {
    if (!FINALES.has(t.estado)) return 'sin_cambios';
    const ahora = this.reloj.ahora();
    const resultado = await this.db.transaction(async (tx): Promise<ResultadoEvento> => {
      const [nuevo] = await tx.insert(eventoPago).values({ clave: `${t.id}:${t.estado}`, carga, recibidoEn: ahora }).onConflictDoNothing().returning({ id: eventoPago.id });
      if (!nuevo) return 'repetido';
      const [p] = await tx.select().from(pago).where(eq(pago.referencia, t.referencia)).for('update');
      if (!p) return 'desconocido';
      await tx.update(eventoPago).set({ pagoId: p.id }).where(eq(eventoPago.id, nuevo.id));
      if (!coincidePago(p, t)) {
        this.log.warn(`La transacción ${t.id} no coincide con el pago ${p.referencia}`);
        return 'no_coincide';
      }
      if (t.estado !== 'APPROVED') {
        if (p.estado === 'pendiente') await tx.update(pago).set({ estado: 'rechazado', transaccionId: t.id }).where(eq(pago.id, p.id));
        return 'rechazado';
      }
      const [s] = await tx.select().from(suscripcion).where(eq(suscripcion.id, p.suscripcionId)).for('update');
      const r = aplicarPago(aDominio(s!), { aplicadoEn: p.aplicadoEn }, ahora);
      if (!r.aplicado) return 'repetido';
      await tx.update(suscripcion).set({ estado: r.suscripcion.estado, vigenteHasta: r.suscripcion.vigenteHasta, canceladaEn: null }).where(eq(suscripcion.id, s!.id));
      await tx.update(pago).set({ estado: 'aprobado', transaccionId: t.id, aplicadoEn: ahora }).where(eq(pago.id, p.id));
      await tx.insert(auditoria).values({
        accion: 'suscripcion.pago_aplicado',
        objetoTipo: 'suscripcion',
        objetoId: s!.id,
        antes: { estado: s!.estado, vigenteHasta: s!.vigenteHasta },
        despues: { estado: r.suscripcion.estado, vigenteHasta: r.suscripcion.vigenteHasta, referencia: p.referencia },
      });
      return 'aplicado';
    });
    if (resultado === 'aplicado') this.eventos.emitir('precios.cambiaron', {});
    return resultado;
  }

  /* ---------------- Tarea periódica del worker ---------------- */

  /** Vence suscripciones, cobra las renovaciones automáticas y concilia pagos pendientes (ADR-0031). */
  async tareaPeriodica(): Promise<{ vencidas: number; renovadas: number; conciliados: number; abandonados: number }> {
    const ahora = this.reloj.ahora();
    const porVencer = await this.db
      .select()
      .from(suscripcion)
      .where(and(inArray(suscripcion.estado, ['activa', 'cancelada']), lte(suscripcion.vigenteHasta, ahora)));
    for (const s of porVencer) {
      await this.db.update(suscripcion).set({ estado: vencerSuscripcion(aDominio(s), ahora).estado }).where(eq(suscripcion.id, s.id));
    }

    let renovadas = 0;
    const candidatas = await this.db
      .select()
      .from(suscripcion)
      .where(and(eq(suscripcion.estado, 'activa'), eq(suscripcion.renovacionAutomatica, true), lte(suscripcion.vigenteHasta, new Date(ahora.getTime() + VENTANA_RENOVACION_MS))));
    for (const s of candidatas) {
      const intentos = await this.db
        .select({ estado: pago.estado, creadoEn: pago.creadoEn })
        .from(pago)
        .where(and(eq(pago.suscripcionId, s.id), eq(pago.automatico, true), gte(pago.creadoEn, new Date(s.vigenteHasta!.getTime() - VENTANA_RENOVACION_MS))));
      const renovable = { ...aDominio(s), renovacionAutomatica: s.renovacionAutomatica, metodoPagoId: s.metodoPagoId };
      if (!debeRenovar(renovable, intentos as Parameters<typeof debeRenovar>[1], ahora)) continue;
      const [m] = await this.db.select().from(metodoPago).where(and(eq(metodoPago.id, s.metodoPagoId!), isNull(metodoPago.eliminadoEn)));
      if (!m?.fuenteId) {
        await this.db.update(suscripcion).set({ renovacionAutomatica: false }).where(eq(suscripcion.id, s.id));
        continue;
      }
      try {
        const { pago: p } = await this.prepararPago(s.usuarioId, s.plan as 'comercio' | 'multisede', s.periodo as 'mensual' | 'anual', `${m.tipo}_GUARDADO`, true);
        const terminos = await this.pasarela.terminos();
        await this.cobrar(p, { tipo: 'FUENTE', fuenteId: m.fuenteId, tipoFuente: m.tipo as 'CARD' | 'NEQUI' }, terminos, await this.correo(s.usuarioId), `Renovación plan ${PLANES[s.plan as Plan].nombre}`);
        renovadas++;
      } catch (e) {
        this.log.warn(`Renovación de ${s.id}: ${(e as Error).message}`);
      }
    }

    let conciliados = 0;
    let abandonados = 0;
    const pendientes = await this.db
      .select()
      .from(pago)
      .where(and(eq(pago.estado, 'pendiente'), lt(pago.creadoEn, new Date(ahora.getTime() - CONCILIAR_DESPUES_MS))));
    for (const p of pendientes) {
      const t = p.transaccionId ? await this.pasarela.consultarTransaccion(p.transaccionId).catch(() => null) : null;
      if (t && FINALES.has(t.estado) && (await this.aplicarTransaccion(t, { origen: 'conciliacion', transaccion: t })) !== 'sin_cambios') conciliados++;
      else if (p.creadoEn.getTime() < ahora.getTime() - ABANDONAR_DESPUES_MS) {
        await this.db.update(pago).set({ estado: 'abandonado' }).where(and(eq(pago.id, p.id), eq(pago.estado, 'pendiente')));
        abandonados++;
      }
    }
    // Un cambio de plan cambia qué promociones están en pausa (RN-C08): la comparación no espera la caché.
    if (porVencer.length > 0 || renovadas > 0 || conciliados > 0) this.eventos.emitir('precios.cambiaron', {});
    return { vencidas: porVencer.length, renovadas, conciliados, abandonados };
  }

  /** Página del banco de pruebas de PSE del simulador: aplica el resultado como lo haría el evento de la pasarela. */
  async referenciaDeTransaccion(transaccionId: string): Promise<string | null> {
    const [p] = await this.db.select({ referencia: pago.referencia }).from(pago).where(eq(pago.transaccionId, transaccionId));
    return p?.referencia ?? null;
  }
}

