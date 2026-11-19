import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Correccion, DecisionModeracion, Denuncia } from '@pj/contracts';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { UsuarioActual } from '../../comun/auth';
import { Cifrador, CIFRADOR, huella } from '../../comun/cripto';
import { BusEventos, type MapaEventos } from '../../comun/eventos';
import { ErrorHttp } from '../../comun/http';
import { Reloj } from '../../comun/reloj';
import { DB, type Db, type Ejecutor } from '../../infra/db';
import { auditoria, casoModeracion, establecimiento, precioVigente, reportePrecio, solicitudCorreccion, usuario } from '../../infra/esquema';
import { ProyectorPrecioVigente } from '../precios';
import { RegistroDecisiones } from './registro-decisiones';

const PRIORIDAD_DENUNCIA: Record<Denuncia['motivo'], number> = {
  valor_erroneo: 2,
  producto_erroneo: 3,
  establecimiento_erroneo: 3,
  duplicado: 4,
  spam: 2,
  otro: 4,
};
const CORRECCIONES_POR_CONTACTO_AL_DIA = 5;

/** RF-13, RF-14, RF-16 (ADR-0016, ADR-0019): moderación con acciones reversibles y auditadas. */
@Injectable()
export class ModeracionServicio {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    private readonly reloj: Reloj,
    private readonly proyector: ProyectorPrecioVigente,
    private readonly eventos: BusEventos,
    private readonly extensiones: RegistroDecisiones,
  ) {
    eventos.suscribir('caso.requerido', async (c) => {
      await this.abrirCaso(c);
    });
  }

  async abrirCaso(c: MapaEventos['caso.requerido'], ejecutor: Ejecutor = this.db): Promise<string> {
    const [caso] = await ejecutor.insert(casoModeracion).values(c).returning({ id: casoModeracion.id });
    return caso!.id;
  }

  async denunciar(d: Denuncia): Promise<{ casoId: string }> {
    return { casoId: await this.abrirCaso({ tipo: 'denuncia', objetoTipo: d.tipoObjeto, objetoId: d.objetoId, motivo: `${d.motivo}${d.detalle ? `: ${d.detalle}` : ''}`, prioridad: PRIORIDAD_DENUNCIA[d.motivo] }) };
  }

  /** RF-16 / EC-11: el precio cuestionado queda «en revisión» de inmediato y se abre un caso prioritario. */
  async solicitarCorreccion(c: Correccion): Promise<{ solicitudId: string; casoId: string }> {
    const ahora = this.reloj.ahora();
    const contactoHash = huella(c.contacto);
    const [previas] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(solicitudCorreccion)
      .where(and(eq(solicitudCorreccion.contactoHash, contactoHash), gte(solicitudCorreccion.creadaEn, new Date(ahora.getTime() - 86_400_000))));
    if ((previas?.n ?? 0) >= CORRECCIONES_POR_CONTACTO_AL_DIA) throw new ErrorHttp(HttpStatus.TOO_MANY_REQUESTS, 'Límite de solicitudes alcanzado', undefined, { retryAfter: 86_400 });
    const [est] = await this.db.select({ id: establecimiento.id }).from(establecimiento).where(eq(establecimiento.id, c.establecimientoId));
    if (!est) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Establecimiento no encontrado');

    const resultado = await this.db.transaction(async (tx) => {
      const [s] = await tx
        .insert(solicitudCorreccion)
        .values({ establecimientoId: c.establecimientoId, reporteId: c.reporteId ?? null, descripcion: c.descripcion, contactoCifrado: this.cifrador.cifrar(c.contacto), contactoHash, creadaEn: ahora })
        .returning({ id: solicitudCorreccion.id });
      const filtroPar = c.reporteId
        ? sql`AND (presentacion_id, establecimiento_id) IN (SELECT presentacion_id, establecimiento_id FROM reporte_precio WHERE id = ${c.reporteId})`
        : sql``;
      await tx.execute(sql`UPDATE precio_vigente SET en_revision = true WHERE establecimiento_id = ${c.establecimientoId} ${filtroPar}`);
      const casoId = await this.abrirCaso(
        { tipo: 'correccion_comercio', objetoTipo: c.reporteId ? 'reporte' : 'establecimiento', objetoId: c.reporteId ?? c.establecimientoId, motivo: `Solicitud de corrección: ${c.descripcion}`, prioridad: 1 },
        tx,
      );
      return { solicitudId: s!.id, casoId };
    });
    this.eventos.emitir('precios.cambiaron', { establecimientoId: c.establecimientoId });
    return resultado;
  }

  /** Cola priorizada con el contexto que pidió la entrevista M-01: valor, mediana, antigüedad de la cuenta y confirmaciones. */
  async listarCasos(estado: 'abierto' | 'resuelto', limite = 50) {
    const r = await this.db.execute(sql`
      SELECT c.id, c.tipo, c.objeto_tipo, c.objeto_id, c.motivo, c.prioridad, c.estado, c.creado_en, c.decision,
             r.valor_cop, r.precio_unidad, r.desviacion, r.anomalo, r.estado AS estado_reporte,
             pv.valor_cop AS valor_publicado, pv.confianza, pv.confirmaciones,
             date_part('day', now() - u.creado_en)::int AS antiguedad_cuenta_dias,
             e.nombre AS establecimiento_nombre, e.direccion AS establecimiento_direccion, e.barrio AS establecimiento_barrio,
             e.lat AS establecimiento_lat, e.lon AS establecimiento_lon, p.nombre AS producto_nombre
      FROM caso_moderacion c
      LEFT JOIN establecimiento e ON c.objeto_tipo = 'establecimiento' AND e.id = c.objeto_id
      LEFT JOIN producto p ON c.objeto_tipo = 'producto' AND p.id = c.objeto_id
      LEFT JOIN reporte_precio r ON c.objeto_tipo = 'reporte' AND r.id = c.objeto_id
      LEFT JOIN precio_vigente pv ON pv.presentacion_id = r.presentacion_id AND pv.establecimiento_id = r.establecimiento_id
      LEFT JOIN usuario u ON u.id = r.usuario_id
      WHERE c.estado = ${estado}
      ORDER BY c.prioridad, c.creado_en
      LIMIT ${limite}`);
    return r.rows;
  }

  async decidir(casoId: string, d: DecisionModeracion, moderador: UsuarioActual) {
    const ahora = this.reloj.ahora();
    await this.db.transaction(async (tx) => {
      const [caso] = await tx.select().from(casoModeracion).where(eq(casoModeracion.id, casoId));
      if (!caso) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Caso no encontrado');
      if (caso.estado !== 'abierto') throw new ErrorHttp(HttpStatus.CONFLICT, 'El caso ya fue resuelto');
      const auditar = (accion: string, objetoTipo: string, objetoId: string, antes: unknown, despues: unknown) =>
        tx.insert(auditoria).values({ actorId: moderador.id, accion, objetoTipo, objetoId, antes, despues, en: ahora });

      if (d.accion === 'ocultar' || d.accion === 'restaurar') {
        if (caso.objetoTipo !== 'reporte') throw new ErrorHttp(HttpStatus.UNPROCESSABLE_ENTITY, 'Solo se ocultan o restauran reportes');
        const [r] = await tx.select().from(reportePrecio).where(eq(reportePrecio.id, caso.objetoId));
        if (!r) throw new ErrorHttp(HttpStatus.NOT_FOUND, 'Reporte no encontrado');
        const nuevo = d.accion === 'ocultar' ? 'oculto' : 'publicado';
        // Restaurar también confirma el valor: deja de tratarse como anomalía pendiente.
        await tx.update(reportePrecio).set({ estado: nuevo, anomalo: d.accion === 'restaurar' ? false : r.anomalo }).where(eq(reportePrecio.id, r.id));
        await auditar(d.accion, 'reporte', r.id, { estado: r.estado, anomalo: r.anomalo }, { estado: nuevo });
        await this.proyector.recalcular(tx, r.presentacionId, r.establecimientoId, ahora);
      } else if (d.accion === 'fusionar') {
        if (caso.objetoTipo !== 'establecimiento' || !d.destinoId) throw new ErrorHttp(HttpStatus.UNPROCESSABLE_ENTITY, 'Indique el establecimiento destino');
        await tx.update(establecimiento).set({ fusionadoEn: d.destinoId }).where(eq(establecimiento.id, caso.objetoId));
        const pares = await tx.execute<{ presentacion_id: string }>(sql`
          UPDATE reporte_precio SET establecimiento_id = ${d.destinoId} WHERE establecimiento_id = ${caso.objetoId} RETURNING presentacion_id`);
        await tx.delete(precioVigente).where(eq(precioVigente.establecimientoId, caso.objetoId));
        for (const p of new Set(pares.rows.map((x) => x.presentacion_id))) await this.proyector.recalcular(tx, p, d.destinoId, ahora);
        await auditar('fusionar', 'establecimiento', caso.objetoId, null, { fusionadoEn: d.destinoId });
      } else if (d.accion === 'rechazar' && (caso.tipo === 'establecimiento_nuevo' || caso.tipo === 'producto_nuevo')) {
        // RF-14: una alta rechazada deja de aparecer en el directorio y en la búsqueda; sus precios dejan de publicarse.
        if (caso.tipo === 'establecimiento_nuevo') {
          await tx.update(establecimiento).set({ estado: 'rechazado' }).where(eq(establecimiento.id, caso.objetoId));
          await tx.delete(precioVigente).where(eq(precioVigente.establecimientoId, caso.objetoId));
        } else {
          await tx.execute(sql`UPDATE producto SET estado = 'rechazado' WHERE id = ${caso.objetoId}`);
          await tx.delete(precioVigente).where(eq(precioVigente.productoId, caso.objetoId));
        }
        await auditar('rechazar', caso.objetoTipo, caso.objetoId, null, { estado: 'rechazado' });
      } else if (d.accion === 'verificar' || d.accion === 'rechazar') {
        // Puerto de extensión (ADR-0024): el módulo dueño del tipo de caso aplica la decisión (p. ej. ADR-0027).
        const manejador = this.extensiones.para(caso.tipo);
        if (!manejador) throw new ErrorHttp(HttpStatus.UNPROCESSABLE_ENTITY, 'Este tipo de caso no admite esa decisión');
        await manejador(tx, caso.objetoId, d.accion, moderador.id);
        await auditar(d.accion, caso.objetoTipo, caso.objetoId, null, { decision: d.accion });
      } else if (d.accion === 'suspender_cuenta') {
        const autorId =
          caso.objetoTipo === 'reporte'
            ? (await tx.select({ u: reportePrecio.usuarioId }).from(reportePrecio).where(eq(reportePrecio.id, caso.objetoId)))[0]?.u
            : null;
        if (!autorId) throw new ErrorHttp(HttpStatus.UNPROCESSABLE_ENTITY, 'El caso no tiene una cuenta asociada');
        await tx.update(usuario).set({ estado: 'suspendido' }).where(eq(usuario.id, autorId));
        await auditar('suspender_cuenta', 'usuario', autorId, { estado: 'activo' }, { estado: 'suspendido' });
      } else {
        await auditar('descartar', caso.objetoTipo, caso.objetoId, null, null);
      }
      // «Descartar» un caso de alta nueva significa aceptarla sin cambios: el elemento pasa a activo.
      if (d.accion === 'descartar' && caso.tipo === 'establecimiento_nuevo') {
        await tx.update(establecimiento).set({ estado: 'activo' }).where(eq(establecimiento.id, caso.objetoId));
      }
      if (d.accion === 'descartar' && caso.tipo === 'producto_nuevo') {
        await tx.execute(sql`UPDATE producto SET estado = 'activo' WHERE id = ${caso.objetoId}`);
      }
      if (caso.tipo === 'correccion_comercio') {
        await tx.execute(sql`UPDATE solicitud_correccion SET estado = 'atendida' WHERE estado = 'abierta'
          AND (reporte_id = ${caso.objetoId} OR (reporte_id IS NULL AND establecimiento_id = ${caso.objetoId}))`);
        await tx.execute(sql`UPDATE precio_vigente SET en_revision = false WHERE en_revision AND NOT EXISTS (
          SELECT 1 FROM solicitud_correccion s WHERE s.estado = 'abierta' AND s.establecimiento_id = precio_vigente.establecimiento_id)`);
      }
      await tx.update(casoModeracion).set({ estado: 'resuelto', decision: d.accion, nota: d.nota ?? null, moderadorId: moderador.id, resueltoEn: ahora }).where(eq(casoModeracion.id, casoId));
    });
    this.eventos.emitir('precios.cambiaron', {});
    return { casoId, estado: 'resuelto', decision: d.accion };
  }
}
