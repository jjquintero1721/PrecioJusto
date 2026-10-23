import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type { EventoPago, MiSuscripcion, NuevaSuscripcion, PagoIniciado } from '@pj/contracts';
import {
  aplicarPago,
  cancelarSuscripcion,
  coincidePago,
  PLANES,
  planVigente,
  precioPlan,
  referenciaPago,
  vencerSuscripcion,
  type Plan,
  type Suscripcion,
} from '@pj/domain';
import { and, desc, eq, inArray, lt, lte, sql } from 'drizzle-orm';
import { z } from 'zod';
import { CONFIG, type Config } from '../../comun/config';
import { ErrorHttp } from '../../comun/http';
import { Reloj } from '../../comun/reloj';
import { DB, type Db, type Ejecutor } from '../../infra/db';
import { auditoria, eventoPago, pago, suscripcion } from '../../infra/esquema';
import { eventoAutentico, PasarelaPagos, type Transaccion } from './pasarela';

type FilaSuscripcion = typeof suscripcion.$inferSelect;

const CONCILIAR_DESPUES_MS = 15 * 60_000;
const ABANDONAR_DESPUES_MS = 24 * 3_600_000;
const FINALES = new Set(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR']);

const TransaccionEvento = z.object({
  id: z.string().min(1),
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

export type ResultadoEvento = 'aplicado' | 'rechazado' | 'repetido' | 'desconocido' | 'no_coincide' | 'sin_cambios';

/** Suscripciones prepagadas de comercios (ADR-0028 a ADR-0030). El núcleo no depende de este módulo. */
@Injectable()
export class SuscripcionesServicio {
  private readonly log = new Logger('Suscripciones');

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(CONFIG) private readonly config: Config,
    private readonly reloj: Reloj,
    private readonly pasarela: PasarelaPagos,
  ) {}

  get habilitado(): boolean {
    return this.config.PAGOS_HABILITADOS === 'true';
  }

  catalogo() {
    return (Object.keys(PLANES) as Plan[]).map((plan) => ({ plan, ...PLANES[plan] }));
  }

  private async ultima(usuarioId: string, ejecutor: Ejecutor = this.db): Promise<FilaSuscripcion | null> {
    const [s] = await ejecutor.select().from(suscripcion).where(eq(suscripcion.usuarioId, usuarioId)).orderBy(desc(suscripcion.creadoEn)).limit(1);
    return s ?? null;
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
    const pagos = s
      ? await this.db
          .select({ referencia: pago.referencia, montoCentavos: pago.montoCentavos, moneda: pago.moneda, estado: pago.estado, creadoEn: pago.creadoEn })
          .from(pago)
          .where(eq(pago.suscripcionId, s.id))
          .orderBy(desc(pago.creadoEn))
          .limit(10)
      : [];
    return {
      planVigente: l.plan,
      limites: { establecimientos: l.establecimientos, promocionesPorEstablecimiento: l.promocionesPorEstablecimiento },
      suscripcion: s ? { id: s.id, plan: s.plan as Plan, periodo: s.periodo as 'mensual' | 'anual', estado: s.estado as Suscripcion['estado'], vigenteHasta: s.vigenteHasta?.toISOString() ?? null } : null,
      pagos: pagos.map((p) => ({ ...p, estado: p.estado as MiSuscripcion['pagos'][number]['estado'], creadoEn: p.creadoEn.toISOString() })),
      pasarela: this.pasarela.nombre,
    };
  }

  /** RF-C09: prepara el pago de un periodo; el monto sale del catálogo (RN-C09), nunca del cliente. */
  async iniciarPago(usuarioId: string, pedido: NuevaSuscripcion): Promise<PagoIniciado> {
    const ahora = this.reloj.ahora();
    const { referencia, montoCentavos, moneda } = await this.db.transaction(async (tx) => {
      const actual = await this.ultima(usuarioId, tx);
      const vigente = actual ? planVigente(aDominio(actual), ahora) : 'esencial';
      if (actual && vigente !== 'esencial' && vigente !== pedido.plan) {
        throw new ErrorHttp(HttpStatus.CONFLICT, 'Ya tienes otro plan vigente', `Tu plan ${PLANES[vigente].nombre} sigue vigente; podrás cambiar de plan cuando venza.`);
      }
      // Renovación del plan vigente o nuevo intento de un pago pendiente: se reutiliza la suscripción.
      const reutilizar = actual && (vigente !== 'esencial' || actual.estado === 'pendiente_pago');
      const [s] = reutilizar
        ? await tx.update(suscripcion).set({ plan: pedido.plan, periodo: pedido.periodo }).where(eq(suscripcion.id, actual.id)).returning()
        : await tx.insert(suscripcion).values({ usuarioId, plan: pedido.plan, periodo: pedido.periodo }).returning();
      const [{ n } = { n: 0 }] = await tx.select({ n: sql<number>`count(*)::int` }).from(pago).where(eq(pago.suscripcionId, s!.id));
      const monto = precioPlan(pedido.plan, pedido.periodo);
      const ref = referenciaPago(s!.id, n + 1);
      await tx.insert(pago).values({ suscripcionId: s!.id, referencia: ref, ...monto, pasarela: this.pasarela.nombre });
      return { referencia: ref, ...monto };
    });
    try {
      const urlRetorno = new URL(`/api/v1/pagos/retorno?referencia=${encodeURIComponent(referencia)}`, this.config.URL_PUBLICA).toString();
      return { referencia, urlPago: await this.pasarela.prepararPago({ referencia, montoCentavos, moneda, urlRetorno }) };
    } catch (e) {
      // EC-16: si la pasarela no responde, solo falla el pago; nada más se ve afectado.
      this.log.warn(`No se pudo preparar el pago ${referencia}: ${(e as Error).message}`);
      await this.db.update(pago).set({ estado: 'abandonado' }).where(eq(pago.referencia, referencia));
      throw new ErrorHttp(HttpStatus.SERVICE_UNAVAILABLE, 'La pasarela de pagos no está disponible', 'Inténtalo de nuevo en unos minutos.');
    }
  }

  /** RN-C07: cancelar evita nuevos periodos; los beneficios siguen hasta la fecha de fin. */
  async cancelar(usuarioId: string): Promise<void> {
    const s = await this.ultima(usuarioId);
    if (!s) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'No tienes una suscripción');
    const nueva = cancelarSuscripcion(aDominio(s));
    await this.db.update(suscripcion).set({ estado: nueva.estado, canceladaEn: this.reloj.ahora() }).where(eq(suscripcion.id, s.id));
  }

  /** ADR-0030: un evento solo se procesa si su firma es auténtica. */
  async procesarEvento(evento: EventoPago): Promise<ResultadoEvento> {
    if (!eventoAutentico(evento, this.config.PAGOS_SECRETO_EVENTOS)) throw new ErrorHttp(HttpStatus.UNAUTHORIZED, 'Firma del evento inválida');
    if (evento.event !== 'transaction.updated') return 'sin_cambios';
    const t = TransaccionEvento.parse(evento.data['transaction']);
    return this.aplicarTransaccion({ id: t.id, referencia: t.reference, estado: t.status, montoCentavos: t.amount_in_cents, moneda: t.currency }, evento);
  }

  /** Aplica el resultado de una transacción una sola vez, venga del evento o de la conciliación (RN-C09). */
  async aplicarTransaccion(t: Transaccion, carga: unknown): Promise<ResultadoEvento> {
    if (!FINALES.has(t.estado)) return 'sin_cambios';
    const ahora = this.reloj.ahora();
    return this.db.transaction(async (tx) => {
      const [nuevo] = await tx
        .insert(eventoPago)
        .values({ clave: `${t.id}:${t.estado}`, carga, recibidoEn: ahora })
        .onConflictDoNothing()
        .returning({ id: eventoPago.id });
      if (!nuevo) return 'repetido';
      const [p] = await tx.select().from(pago).where(eq(pago.referencia, t.referencia)).for('update');
      if (!p) return 'desconocido';
      await tx.update(eventoPago).set({ pagoId: p.id }).where(eq(eventoPago.id, nuevo.id));
      if (!coincidePago(p, t)) {
        this.log.warn(`El evento ${t.id} no coincide con el pago ${p.referencia}`);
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
  }

  /** Tarea periódica del worker: vence suscripciones y concilia pagos pendientes (ADR-0029, ADR-0030). */
  async tareaPeriodica(): Promise<{ vencidas: number; conciliados: number; abandonados: number }> {
    const ahora = this.reloj.ahora();
    const porVencer = await this.db
      .select()
      .from(suscripcion)
      .where(and(inArray(suscripcion.estado, ['activa', 'cancelada']), lte(suscripcion.vigenteHasta, ahora)));
    for (const s of porVencer) {
      await this.db.update(suscripcion).set({ estado: vencerSuscripcion(aDominio(s), ahora).estado }).where(eq(suscripcion.id, s.id));
    }

    let conciliados = 0;
    let abandonados = 0;
    const pendientes = await this.db
      .select()
      .from(pago)
      .where(and(eq(pago.estado, 'pendiente'), lt(pago.creadoEn, new Date(ahora.getTime() - CONCILIAR_DESPUES_MS))));
    for (const p of pendientes) {
      const t = await this.pasarela.consultar(p.referencia).catch(() => null);
      if (t && (await this.aplicarTransaccion(t, { origen: 'conciliacion', transaccion: t })) !== 'sin_cambios') conciliados++;
      else if (p.creadoEn.getTime() < ahora.getTime() - ABANDONAR_DESPUES_MS) {
        await this.db.update(pago).set({ estado: 'abandonado' }).where(and(eq(pago.id, p.id), eq(pago.estado, 'pendiente')));
        abandonados++;
      }
    }
    return { vencidas: porVencer.length, conciliados, abandonados };
  }

  /** Datos que muestra la página de la pasarela simulada. */
  async pagoPendiente(referencia: string) {
    const [p] = await this.db.select().from(pago).where(eq(pago.referencia, referencia));
    return p ?? null;
  }
}
