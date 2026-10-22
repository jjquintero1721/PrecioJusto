import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { NuevoReporte, ResultadoReporte } from '@pj/contracts';
import { detectarAnomalia, ErrorDominio, precioPorUnidad } from '@pj/domain';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { UsuarioActual } from '../../comun/auth';
import { BusEventos } from '../../comun/eventos';
import { ErrorHttp } from '../../comun/http';
import { Reloj } from '../../comun/reloj';
import { DB, type Db } from '../../infra/db';
import { precioVigente, reportePrecio } from '../../infra/esquema';
import { CatalogoServicio } from '../catalogo';
import { ConfianzaServicio } from '../confianza';
import { EstablecimientosServicio } from '../establecimientos';
import { ProyectorPrecioVigente } from './proyector';

/** Límites de aportes (RN-09, ADR-0019). */
export const LIMITES_APORTE = { reportesPorVentana: 20, ventanaMin: 10, horasEntreReportesDelPar: 24, horasMaximaAntiguedad: 72 } as const;

const MENSAJES: Record<ResultadoReporte['estado'], string> = {
  vigente: 'Gracias: tu precio quedó vigente',
  advertencia: 'Gracias: tu precio quedó publicado y ganará confianza con otras confirmaciones',
  pendiente: 'Gracias: tu precio es muy distinto de lo usual y quedó pendiente de confirmación',
  no_vigente: 'Gracias: registramos tu precio; necesita más confirmaciones para mostrarse',
};

/** Caso de uso RF-04 (ADR-0004): valida, detecta anomalías, inserta y proyecta en una sola transacción. */
@Injectable()
export class RegistrarReporte {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly reloj: Reloj,
    private readonly catalogo: CatalogoServicio,
    private readonly establecimientos: EstablecimientosServicio,
    private readonly confianza: ConfianzaServicio,
    private readonly proyector: ProyectorPrecioVigente,
    private readonly eventos: BusEventos,
  ) {}

  async ejecutar(dto: NuevoReporte, usuario: UsuarioActual, claveIdempotencia: string): Promise<{ resultado: ResultadoReporte; repetido: boolean }> {
    const previo = await this.resultadoPrevio(claveIdempotencia, usuario.id);
    if (previo) return { resultado: previo, repetido: true };

    const ahora = this.reloj.ahora();
    const autor = await this.confianza.contextoAutor(usuario.id, ahora);
    if (!autor || autor.estado !== 'activo' || !autor.verificado) throw new ErrorHttp(HttpStatus.FORBIDDEN, 'Cuenta no habilitada para reportar');
    if (autor.rol !== 'reportante') throw new ErrorHttp(HttpStatus.FORBIDDEN, 'Solo las cuentas de reportante registran precios de la comunidad');

    const observadoEn = new Date(dto.observadoEn);
    if (observadoEn.getTime() > ahora.getTime() + 5 * 60_000) throw new ErrorDominio('FECHA_FUTURA', 'La fecha de observación está en el futuro');
    if (ahora.getTime() - observadoEn.getTime() > LIMITES_APORTE.horasMaximaAntiguedad * 3_600_000) {
      throw new ErrorDominio('OBSERVACION_ANTIGUA', 'Solo se aceptan observaciones de las últimas 72 horas');
    }
    await this.verificarLimites(usuario.id, dto, ahora);

    const pres = await this.catalogo.obtenerPresentacion(dto.presentacionId);
    let est = await this.establecimientos.obtener(dto.establecimientoId);
    if (est.fusionadoEn) est = await this.establecimientos.obtener(est.fusionadoEn);
    const { valor: precioUnidad, unidadBase } = precioPorUnidad(dto.valorCop, pres);
    const refs = await this.confianza.referenciasAnomalia({ presentacionId: pres.id, productoId: pres.productoId, categoriaId: pres.categoriaId, unidadBase }, ahora);
    // ADR-0023: un cambio grande frente al precio establecido del mismo establecimiento exige corroboración.
    const [publicado] = await this.db
      .select({ precioUnidad: precioVigente.precioUnidad, fuentes: precioVigente.fuentes, estado: precioVigente.estado })
      .from(precioVigente)
      .where(and(eq(precioVigente.presentacionId, pres.id), eq(precioVigente.establecimientoId, est.id)));
    if (publicado && (publicado.estado === 'vigente' || publicado.estado === 'advertencia')) {
      refs.precioDelPar = { precioUnidad: publicado.precioUnidad, fuentes: publicado.fuentes };
    }
    const anomalia = detectarAnomalia(precioUnidad, refs);

    const { reporteId, resultado } = await this.db.transaction(async (tx) => {
      const [r] = await tx
        .insert(reportePrecio)
        .values({
          presentacionId: pres.id,
          establecimientoId: est.id,
          usuarioId: usuario.id,
          fuente: autor.fuente,
          valorCop: dto.valorCop,
          precioUnidad,
          observadoEn,
          recibidoEn: ahora,
          cercaniaVerificada: dto.cercaniaVerificada,
          precision: dto.precisionUbicacion,
          conFoto: dto.conFoto,
          desviacion: anomalia.desviacion ?? null,
          anomalo: anomalia.anomalo,
          claveIdempotencia,
        })
        .returning({ id: reportePrecio.id });
      return { reporteId: r!.id, resultado: await this.proyector.recalcular(tx, pres.id, est.id, ahora) };
    });

    if (anomalia.anomalo) {
      this.eventos.emitir('caso.requerido', { tipo: 'anomalia', objetoTipo: 'reporte', objetoId: reporteId, motivo: `Precio atípico (${anomalia.motivo})`, prioridad: 3 });
    }
    this.eventos.emitir('precios.cambiaron', { presentacionId: pres.id, establecimientoId: est.id });

    // El estado que ve el reportante es el de su propio reporte: el del grupo publicado si pertenece a él.
    const enGrupoPublicado = resultado?.reporteIds.includes(reporteId) ?? false;
    const estado = enGrupoPublicado ? resultado!.estado : anomalia.anomalo ? 'pendiente' : 'no_vigente';
    return {
      repetido: false,
      resultado: {
        reporteId,
        estado,
        confianza: resultado?.confianza ?? 0,
        fuentes: resultado?.fuentes ?? 1,
        precioUnidad,
        unidadBase,
        anomalo: anomalia.anomalo,
        mensaje: MENSAJES[estado],
      },
    };
  }

  private async verificarLimites(usuarioId: string, dto: NuevoReporte, ahora: Date): Promise<void> {
    const desde = new Date(ahora.getTime() - LIMITES_APORTE.ventanaMin * 60_000);
    const [recientes] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(reportePrecio)
      .where(and(eq(reportePrecio.usuarioId, usuarioId), gte(reportePrecio.recibidoEn, desde)));
    if ((recientes?.n ?? 0) >= LIMITES_APORTE.reportesPorVentana) {
      throw new ErrorHttp(HttpStatus.TOO_MANY_REQUESTS, 'Límite de aportes alcanzado', 'Máximo 20 reportes cada 10 minutos', { retryAfter: 600 });
    }
    const desdePar = new Date(ahora.getTime() - LIMITES_APORTE.horasEntreReportesDelPar * 3_600_000);
    const [par] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(reportePrecio)
      .where(
        and(
          eq(reportePrecio.usuarioId, usuarioId),
          eq(reportePrecio.presentacionId, dto.presentacionId),
          eq(reportePrecio.establecimientoId, dto.establecimientoId),
          gte(reportePrecio.recibidoEn, desdePar),
        ),
      );
    if ((par?.n ?? 0) > 0) {
      throw new ErrorHttp(HttpStatus.TOO_MANY_REQUESTS, 'Ya reportaste este producto aquí', 'Puedes reportar el mismo producto en el mismo lugar una vez cada 24 horas', { retryAfter: 86_400 });
    }
  }

  private async resultadoPrevio(clave: string, usuarioId: string): Promise<ResultadoReporte | null> {
    const [r] = await this.db.select().from(reportePrecio).where(eq(reportePrecio.claveIdempotencia, clave));
    if (!r) return null;
    if (r.usuarioId !== usuarioId) throw new ErrorHttp(HttpStatus.CONFLICT, 'Clave de idempotencia ya usada');
    const pres = await this.catalogo.obtenerPresentacion(r.presentacionId);
    const [pv] = await this.db
      .select()
      .from(precioVigente)
      .where(and(eq(precioVigente.presentacionId, r.presentacionId), eq(precioVigente.establecimientoId, r.establecimientoId)));
    const { valor, unidadBase } = precioPorUnidad(r.valorCop, pres);
    const estado = (pv?.estado ?? 'no_vigente') as ResultadoReporte['estado'];
    return { reporteId: r.id, estado, confianza: pv?.confianza ?? 0, fuentes: pv?.fuentes ?? 1, precioUnidad: valor, unidadBase, anomalo: r.anomalo, mensaje: MENSAJES[estado] };
  }
}
